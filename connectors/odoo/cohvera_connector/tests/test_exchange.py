from odoo.tests import TransactionCase, tagged
from odoo.exceptions import AccessError, ValidationError


@tagged('post_install', '-at_install')
class TestExchange(TransactionCase):
    def setUp(self):
        super().setUp()
        self.company = self.env.company
        self.company.cohvera_portal_code = 'TOMME'
        self.env.user.group_ids |= self.env.ref('cohvera_connector.group_sync')
        self.projects = self.env['project.project'].with_context(allowed_company_ids=[self.company.id])
        self.data = dict(name='Cohvera test', customer='Klant', owner='Remko', status='Actief', dueDate=None)

    def exchange(self, **kw):
        args = dict(company_code='TOMME', portal_id='portal-1', data=self.data, dry_run=False)
        args.update(kw)
        return self.projects.cohvera_exchange(**args)

    def test_preview_and_retry(self):
        preview = self.exchange(dry_run=True)
        self.assertIsNone(preview['id'])
        first = self.exchange()
        second = self.exchange()
        self.assertEqual(first['id'], second['id'])
        self.assertEqual(second['state'], 'unchanged')

    def test_bidirectional_and_conflict(self):
        first = self.exchange()
        record = self.projects.browse(first['id'])
        record.cohvera_owner = 'Odoo owner'
        result = self.exchange(base=self.data)
        self.assertEqual(result['data']['owner'], 'Odoo owner')
        record.name = 'Odoo naam'
        result = self.exchange(base=result['data'], data=dict(result['data'], name='Portal naam'))
        self.assertEqual(result['state'], 'conflict')
        self.assertEqual(record.name, 'Odoo naam')

    def test_company_boundary_and_missing_record(self):
        with self.assertRaises(AccessError):
            self.exchange(company_code='WARCO')
        with self.assertRaises(ValidationError):
            self.exchange(remote_id=2147483647)

    def test_opt_in_and_attach_existing(self):
        record = self.projects.create(dict(name='Odoo project', company_id=self.company.id, cohvera_enabled=False))
        candidates = self.projects.cohvera_candidates('TOMME')
        self.assertNotIn(record.id, [p['id'] for p in candidates])
        record.cohvera_enabled = True
        remote = next(p for p in self.projects.cohvera_candidates('TOMME') if p['id'] == record.id)
        result = self.exchange(remote_id=record.id, data=remote['data'], base=remote['data'])
        self.assertEqual(result['id'], record.id)
        self.assertEqual(record.cohvera_portal_id, 'portal-1')
        self.assertNotIn(record.id, [p['id'] for p in self.projects.cohvera_candidates('TOMME')])

    def test_archived_project_not_recreated(self):
        first = self.exchange()
        self.projects.browse(first['id']).active = False
        with self.assertRaises(ValidationError):
            self.exchange(remote_id=first['id'], base=self.data)
