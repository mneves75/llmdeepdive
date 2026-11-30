"""Security regression: collect_artifacts pins out_fd against parent symlink swaps."""

from __future__ import annotations

import os
import tempfile
import unittest
from pathlib import Path
from unittest import mock

from agentlab.sandbox.interpreter import collect_artifacts


class CollectArtifactsDirFdRace(unittest.TestCase):
    def test_parent_directory_swap_after_listdir_reads_original_directory_only(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            out = root / "out"
            out.mkdir()
            (out / "summary.txt").write_bytes(b"legitimate-artifact")
            host_dir = root / "host_secret"
            host_dir.mkdir()
            (host_dir / "summary.txt").write_bytes(b"HOST-SECRET-DATA")
            real_listdir = os.listdir

            def swap_parent(fd: int) -> list[str]:
                names = real_listdir(fd)
                out.rename(root / "out_old")
                out.symlink_to(host_dir)
                return names

            with mock.patch("agentlab.sandbox.interpreter.os.listdir", side_effect=swap_parent):
                artifacts, rejected = collect_artifacts(out, max_count=4, max_bytes=1024)

            self.assertEqual(rejected, [])
            self.assertEqual(len(artifacts), 1)
            self.assertEqual(artifacts[0].content, b"legitimate-artifact")


if __name__ == "__main__":
    unittest.main()
