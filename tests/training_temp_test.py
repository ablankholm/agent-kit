"""Run with python3 -B tests/training_temp_test.py."""
import os
import subprocess
import sys
import tempfile
import threading
import unittest
from concurrent.futures import ThreadPoolExecutor
from contextlib import ExitStack
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path
from unittest.mock import patch
from urllib.request import urlopen

SCRIPTS = Path(__file__).resolve().parents[1] / "plugins/training-companion/skills/training-companion/scripts"
sys.path.insert(0, str(SCRIPTS))
from training_temp import REGISTRATION, sweep, temporary

EXTENSIONS = ("", ".mp3", ".wav", ".vtt", ".mp4", ".png", ".pdf", ".txt",
              ".json", ".zip", ".tar.gz", ".part", ".unknown")
DATA = bytes(range(256)) * 32


class Download(BaseHTTPRequestHandler):
    def do_GET(self):
        self.send_response(200)
        self.end_headers()
        self.wfile.write(DATA)

    def log_message(self, *args):
        pass


class Cleanup(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.run_dir = Path(folder.name)
        self.temp = self.run_dir / "temp"
        self.temp.mkdir()
        self.notes = self.temp / "user-notes.txt"
        self.notes.write_bytes(DATA)

    def assert_clean(self):
        self.assertEqual(list(self.temp.iterdir()), [self.notes])
        self.assertEqual(self.notes.read_bytes(), DATA)

    def consume(self, suffix, delayed=None):
        with ExitStack() as step:
            owner = delayed if delayed is not None else step
            path = owner.enter_context(temporary(self.run_dir, suffix))
            self.assertTrue((self.temp / (".owned-" + path.name)).exists())
            with urlopen(self.url, timeout=5) as response:
                path.write_bytes(response.read())
            self.assertEqual(path.read_bytes(), DATA)
        # Observe before the next step or any end-of-run sweep.
        self.assertFalse(path.exists(), "deferred until completion")

    def test_downloads_and_deferred_cleanup_control(self):
        with HTTPServer(("127.0.0.1", 0), Download) as server:
            self.url = "http://127.0.0.1:%d/file" % server.server_port
            thread = threading.Thread(target=server.serve_forever, daemon=True)
            thread.start()
            try:
                for suffix in EXTENSIONS:
                    with self.subTest(suffix=suffix):
                        self.consume(suffix)
                        self.assert_clean()
                        with ExitStack() as end_of_run:
                            with self.assertRaisesRegex(AssertionError, "deferred until completion"):
                                self.consume(suffix, end_of_run)
                        self.assert_clean()
            finally:
                server.shutdown()
                thread.join()

    def test_exception_and_nested_intermediates(self):
        with self.assertRaisesRegex(RuntimeError, "interrupted"):
            with temporary(self.run_dir) as source:
                source.write_bytes(DATA)
                with temporary(self.run_dir, ".png") as image:
                    image.write_bytes(source.read_bytes())
                self.assertFalse(image.exists())
                self.assertTrue(source.exists())
                raise RuntimeError("interrupted")
        self.assert_clean()

    def restart(self):
        subprocess.run([sys.executable, "-B", str(SCRIPTS / "training_temp.py"),
                        str(self.run_dir)], check=True, timeout=10)

    def test_kill_and_restart(self):
        with temporary(self.run_dir, ".live") as live:
            live.write_bytes(DATA)
            with subprocess.Popen([sys.executable, "-B", str(Path(__file__).resolve()),
                                   "worker", str(self.run_dir)], stdout=subprocess.PIPE,
                                  stdin=subprocess.PIPE) as worker:
                try:
                    self.assertEqual(worker.stdout.readline(), b"ready\n")
                    self.restart()
                    self.assertEqual(len(list(self.temp.glob(".owned-*"))), len(EXTENSIONS)+1)
                    self.assertEqual(sum(p.stat().st_size for p in self.temp.iterdir()
                                         if not p.name.startswith(".")), len(DATA)*(len(EXTENSIONS)+2))
                finally:
                    worker.kill()
                    worker.wait(timeout=10)
            self.assertNotEqual(worker.returncode, 0)
            self.assertEqual(len(list(self.temp.glob(".owned-*"))), len(EXTENSIONS)+1)
            self.restart()
            self.assertEqual(live.read_bytes(), DATA)
            self.assertEqual(len(list(self.temp.iterdir())), 4)
        self.restart()
        self.assert_clean()

    def test_restart_with_different_session_storage(self):
        with tempfile.TemporaryDirectory(prefix="training-companion-") as scratch:
            directory = Path(scratch)
            path = self.abandoned(directory)
            checkpoint = self.run_dir / "checkpoint.json"
            checkpoint.write_text(str(directory))
            with tempfile.TemporaryDirectory() as new_session:
                env = dict(os.environ, TMPDIR=new_session, TMP=new_session, TEMP=new_session)
                subprocess.run([sys.executable, "-B", str(SCRIPTS / "training_temp.py"),
                                checkpoint.read_text()], env=env, check=True, timeout=10)
                self.assertFalse(path.exists())
                self.assertEqual(list((directory / "temp").iterdir()), [])
                self.assertEqual(list(Path(new_session).iterdir()), [])
                self.assertEqual(checkpoint.read_text(), str(directory))

    def test_completion_retries_failed_deletion(self):
        with self.assertRaises(PermissionError):
            with patch.object(Path, "unlink", side_effect=PermissionError):
                with temporary(self.run_dir, ".partial") as path:
                    path.write_bytes(DATA)
        self.assertTrue(path.exists())
        self.assertTrue((self.temp / (".owned-" + path.name)).exists())
        sweep(self.run_dir)
        self.assert_clean()

    def abandoned(self, run):
        with self.assertRaises(PermissionError):
            with patch.object(Path, "unlink", side_effect=PermissionError):
                with temporary(run, ".part") as path:
                    path.write_bytes(DATA)
        return path

    def test_failed_sweep_continues_across_files_and_runs(self):
        other_run = self.run_dir / "other"
        other_run.mkdir()
        blocked = self.abandoned(self.run_dir)
        sibling = self.abandoned(self.run_dir)
        other = self.abandoned(other_run)
        unlink = Path.unlink

        def fail_one(path, **kwargs):
            if path == blocked:
                raise PermissionError("busy")
            unlink(path, **kwargs)

        with patch.object(Path, "unlink", fail_one):
            with self.assertRaisesRegex(OSError, "busy"):
                sweep(self.run_dir, other_run)
        self.assertTrue(blocked.exists())
        self.assertFalse(sibling.exists())
        self.assertFalse(other.exists())
        self.assertEqual(list((other_run / "temp").iterdir()), [])
        self.restart()
        self.assert_clean()

    def test_replaced_file_is_preserved(self):
        with self.assertRaisesRegex(OSError, "identity changed"):
            with temporary(self.run_dir) as path:
                path.unlink()
                path.write_bytes(DATA)
        self.assertEqual(path.read_bytes(), DATA)
        path.unlink()
        abandoned = self.abandoned(self.run_dir)
        abandoned.unlink()
        abandoned.write_bytes(DATA)
        with self.assertRaisesRegex(OSError, "identity changed"):
            sweep(self.run_dir)
        self.assertEqual(abandoned.read_bytes(), DATA)
        abandoned.unlink()
        self.assert_clean()

    def test_interrupted_registration(self):
        name = "c" * 32
        marker = self.temp / (".owned-" + name)
        marker.touch()
        self.restart()
        self.assert_clean()
        marker.write_bytes(REGISTRATION)
        (self.temp / (".original-" + name)).touch()
        self.restart()
        self.assert_clean()

    def test_simultaneous_restarts(self):
        for _ in range(8):
            self.abandoned(self.run_dir)
        with ThreadPoolExecutor(max_workers=2) as pool:
            restarts = [pool.submit(self.restart) for _ in range(2)]
            for restart in restarts:
                restart.result()
        self.assert_clean()

    def test_untracked_and_malformed(self):
        stray = self.temp / ("a"*32 + ".pdf")
        stray.write_bytes(DATA)
        (self.temp / (".owned-" + stray.name)).touch()
        (self.temp / ".owned-user-notes.txt").touch()
        if os.name != "nt":
            link = self.temp / ("b"*32)
            link.symlink_to(self.notes)
            (self.temp / (".owned-" + link.name)).touch()
            self.restart()
            self.assertTrue(link.is_symlink())
        sweep(self.run_dir)
        self.assertEqual(stray.read_bytes(), DATA)
        self.assertEqual(self.notes.read_bytes(), DATA)


if __name__ == "__main__":
    if sys.argv[1:2] == ["worker"]:
        with ExitStack() as stack:
            for extension in EXTENSIONS:
                stack.enter_context(temporary(sys.argv[2], extension)).write_bytes(DATA)
            print("ready", flush=True)
            sys.stdin.read(1)
    else:
        unittest.main()
