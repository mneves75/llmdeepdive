"""Regression tests for BudgetStore monotonicity, finite bounds, and CAS isolation."""

import math
import tempfile
import unittest
from pathlib import Path

from agentlab.repair.budget import AttemptRecord, BudgetStore, Spent
from agentlab.state.checkpoints import StaleWrite


class BudgetStoreSecurity(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory(prefix="agentlab-budget-")
        self.store = BudgetStore(Path(self.tmp.name) / "budget.db")

    def tearDown(self):
        self.store.close()
        self.tmp.cleanup()

    def test_negative_and_non_finite_deltas_are_rejected(self):
        spent = self.store.load("run-1")
        for kwargs in [
            {"attempts": -1},
            {"tokens": -1},
            {"seconds": -0.1},
            {"seconds": math.inf},
            {"seconds": -math.inf},
            {"seconds": math.nan},
        ]:
            with self.subTest(kwargs=kwargs), self.assertRaises(ValueError):
                self.store.charge("run-1", spent, **kwargs)
        self.assertEqual(self.store.load("run-1"), Spent())

    def test_caller_supplied_counters_cannot_reset_stored_budget_or_history(self):
        record = AttemptRecord(number=1, result="assertion")
        sp1 = self.store.charge("run-2", self.store.load("run-2"), attempts=2, tokens=1000, seconds=12.5, record=record)
        forged = Spent(version=sp1.version, attempts=0, tokens=0, seconds=0.0, history=())
        sp2 = self.store.charge("run-2", forged, attempts=1, tokens=250, seconds=2.5)
        self.assertEqual(sp2.version, 2)
        self.assertEqual(sp2.attempts, 3)
        self.assertEqual(sp2.tokens, 1250)
        self.assertEqual(sp2.seconds, 15.0)
        self.assertEqual(sp2.history, (record,))

    def test_stale_version_raises_stale_write(self):
        sp0 = self.store.load("run-3")
        self.store.charge("run-3", sp0, attempts=1)
        with self.assertRaises(StaleWrite):
            self.store.charge("run-3", sp0, attempts=1)


if __name__ == "__main__":
    unittest.main()
