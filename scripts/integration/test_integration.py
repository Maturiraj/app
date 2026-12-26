"""Run: python -m unittest discover -s scripts/integration"""

import copy
import unittest

import check_scope
import compose


def owner(paths, prefixes, local=()):
    return {"identityPaths": list(paths), "mappings": [], "prefixes": list(prefixes),
            "localOnly": {p: "local-documentation" for p in local}}


MANIFEST = {"version": 1, "owners": {
    "skripte": owner(["app/skripte/page.js"], ["app/skripte/"], ["app/skripte/old.bak"]),
    "atlas": owner(["app/atlas/page.js", "app/skripte/special.js"], ["app/atlas/"]),
}}


class Ownership(unittest.TestCase):
    def setUp(self):
        self.manifest = copy.deepcopy(MANIFEST)
        self.ownership = compose.map_owners(self.manifest)
        self.prefixes = compose.map_prefixes(self.manifest)

    def register(self, module, path, actual=()):
        return compose.register_new(self.manifest, self.ownership, self.prefixes,
                                    {"module": module, "paths": [path]}, dict.fromkeys(actual))

    def test_new_file_in_own_directory_is_registered(self):
        self.assertEqual(self.register("skripte", "app/skripte/new.js"), ["app/skripte/new.js"])
        self.assertIn("app/skripte/new.js", self.manifest["owners"]["skripte"]["identityPaths"])

    def test_new_file_in_foreign_or_unowned_directory_is_rejected(self):
        for path in ("app/atlas/new.js", "lib/new.js"):
            with self.assertRaises(ValueError):
                self.register("skripte", path)

    def test_existing_unregistered_file_is_not_overwritten(self):
        with self.assertRaises(ValueError):
            self.register("skripte", "app/skripte/new.js", ["app/skripte/new.js"])

    def test_registered_file_beats_directory(self):
        self.assertEqual(compose.find_owner("app/skripte/special.js", self.ownership, self.prefixes), "atlas")

    def test_duplicate_prefix_is_rejected(self):
        self.manifest["owners"]["atlas"]["prefixes"].append("app/skripte/")
        with self.assertRaises(ValueError):
            compose.map_prefixes(self.manifest)

    def test_scope_reports_the_real_owner(self):
        paths = ["app/skripte/new.js", "app/skripte/old.bak", "README.md", "app/atlas/page.js", "lib/x.js"]
        self.assertEqual(check_scope.violations(self.manifest, "skripte", paths),
                         [("app/atlas/page.js", "atlas"), ("lib/x.js", None)])

    def test_module_without_app_files_may_only_add_unowned_paths(self):
        self.manifest["owners"]["agent-ops"] = owner([], [])
        self.assertEqual(check_scope.violations(self.manifest, "agent-ops", ["PLAN.md", "app/atlas/new.js"]),
                         [("app/atlas/new.js", "atlas")])

    def test_stray_app_file_is_rejected(self):
        with self.assertRaises(ValueError):
            compose.verify_tree(self.manifest, self.ownership, {"lib/x.js": None})


if __name__ == "__main__":
    unittest.main()
