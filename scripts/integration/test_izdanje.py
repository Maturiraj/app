import unittest
from izdanje import OWNER_ID, approved

SHA = "a" * 40


def comment(**changes):
    return {"id": 1, "body": "ODOBRAVAM " + SHA, "user": {"id": OWNER_ID},
            "created_at": "2026-01-01T11:00:00Z", "updated_at": "2026-01-01T11:00:00Z", **changes}


class ApprovalTest(unittest.TestCase):
    def test_owner_after_checks(self):
        self.assertTrue(approved([comment()], SHA, "2026-01-01T10:00:00Z"))

    def test_no_implicit_or_edited_approval(self):
        for comments in ([], [comment(user={"id": 1})], [comment(body="ODOBRAVAM " + SHA[:7])],
                         [comment(updated_at="2026-01-01T11:05:00Z")],
                         [comment(), comment(id=2, body="STOP")]):
            self.assertFalse(approved(comments, SHA, "2026-01-01T10:00:00Z"))

    def test_stale(self):
        self.assertFalse(approved([comment()], "b" * 40, "2026-01-01T10:00:00Z"))
        self.assertFalse(approved([comment()], SHA, "2026-01-01T11:00:00Z"))
