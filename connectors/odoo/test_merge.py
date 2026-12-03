import importlib.util
from pathlib import Path
import unittest

spec = importlib.util.spec_from_file_location('merge', Path(__file__).parent / 'cohvera_connector' / 'merge.py')
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)
merge = module.merge
BASE = dict(name='Project', customer='Klant', owner='Remko', status='Actief', dueDate=None)


class TestMerge(unittest.TestCase):
    def test_portal_change(self):
        local = dict(BASE, name='Nieuwe naam')
        self.assertEqual(merge(BASE, local, BASE), (local, []))

    def test_odoo_change(self):
        remote = dict(BASE, owner='Milan')
        self.assertEqual(merge(BASE, BASE, remote), (remote, []))

    def test_independent_changes_merge(self):
        local, remote = dict(BASE, name='Nieuw'), dict(BASE, owner='Milan')
        self.assertEqual(merge(BASE, local, remote), (dict(local, owner='Milan'), []))

    def test_same_field_conflict(self):
        result, conflicts = merge(BASE, dict(BASE, name='Portal'), dict(BASE, name='Odoo'))
        self.assertEqual(conflicts, ['name'])
        self.assertEqual(result['name'], 'Odoo')

    def test_retry_after_remote_commit(self):
        changed = dict(BASE, name='Nieuw')
        self.assertEqual(merge(BASE, changed, changed), (changed, []))

    def test_initial_recovery_never_overwrites_differences(self):
        self.assertEqual(merge(None, BASE, dict(BASE, name='Odoo'))[1], ['name'])
        self.assertEqual(merge(None, BASE, BASE), (BASE, []))

    def test_nullable_date_clearing_is_a_change(self):
        old = dict(BASE, dueDate='2026-12-10')
        self.assertEqual(merge(old, BASE, old), (BASE, []))

    def test_conflict_clears_after_values_equal(self):
        changed = dict(BASE, name='Beslist')
        self.assertEqual(merge(BASE, changed, changed), (changed, []))


if __name__ == '__main__':
    unittest.main()
