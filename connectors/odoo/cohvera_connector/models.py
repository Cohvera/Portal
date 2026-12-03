import re
from datetime import date
from odoo import api, fields, models
from odoo.exceptions import AccessError, ValidationError
from .merge import FIELDS, merge


class ResCompany(models.Model):
    _inherit = 'res.company'
    cohvera_portal_code = fields.Char('Cohvera-bedrijfscode', copy=False, groups='base.group_system')
    # Readable to the integration without exposing other company settings.


class Project(models.Model):
    _inherit = 'project.project'

    cohvera_enabled = fields.Boolean('Synchroniseren met Cohvera')
    cohvera_portal_id = fields.Char('Cohvera-projectcode', copy=False, readonly=True, index=True)
    cohvera_customer = fields.Char('Cohvera klantnaam')
    cohvera_owner = fields.Char('Cohvera verantwoordelijke')
    cohvera_status = fields.Char('Cohvera projectstatus', default='Actief')
    cohvera_due_date = fields.Date('Cohvera einddatum')
    _cohvera_identity = models.Constraint('UNIQUE(company_id, cohvera_portal_id)', 'Dit Cohvera-project is al gekoppeld.')

    @api.model
    def _cohvera_company(self, company_code):
        if not self.env.user.has_group('cohvera_connector.group_sync'):
            raise AccessError('Cohvera-integratierecht ontbreekt.')
        ids = self.env.context.get('allowed_company_ids', [])
        if len(ids) != 1 or ids[0] not in self.env.user.company_ids.ids:
            raise AccessError('Selecteer één toegestaan Odoo-bedrijf.')
        company = self.env['res.company'].browse(ids[0])
        # Field is restricted in the UI; elevation only reads this configuration value.
        if not company_code or company.sudo().cohvera_portal_code != company_code:
            raise AccessError('Cohvera-bedrijfscode komt niet overeen met Odoo.')
        return company

    @api.model
    def cohvera_capabilities(self, company_code):
        self._cohvera_company(company_code)
        self.check_access('create')
        self.check_access('write')
        self.check_access('read')
        return {'protocol': 1}

    @api.model
    def cohvera_candidates(self, company_code, after_id=0):
        company = self._cohvera_company(company_code)
        if not isinstance(after_id, int) or after_id < 0:
            raise ValidationError('Ongeldige paginering.')
        records = self.search([
            ('company_id', '=', company.id), ('cohvera_enabled', '=', True),
            ('cohvera_portal_id', '=', False), ('id', '>', after_id),
        ], order='id', limit=100)
        return [{'id': record.id, 'data': record._cohvera_snapshot()} for record in records]

    def _cohvera_snapshot(self):
        self.ensure_one()
        return dict(name=self.name, customer=self.cohvera_customer or '', owner=self.cohvera_owner or '',
                    status=self.cohvera_status or '', dueDate=str(self.cohvera_due_date) if self.cohvera_due_date else None)

    @api.model
    def _cohvera_validate(self, data):
        if not isinstance(data, dict) or set(data) != set(FIELDS):
            raise ValidationError('Ongeldige projectvelden.')
        for key in FIELDS:
            value = data[key]
            if key == 'dueDate':
                if value is not None:
                    try:
                        if not isinstance(value, str) or date.fromisoformat(value).isoformat() != value:
                            raise ValueError()
                    except (ValueError, TypeError):
                        raise ValidationError('Ongeldige einddatum.')
            elif not isinstance(value, str) or len(value) > 2000 or (key == 'name' and not value.strip()):
                raise ValidationError('Ongeldige projectwaarde.')

    @api.model
    def cohvera_exchange(self, company_code, portal_id, data, base=None, remote_id=None, dry_run=True):
        company = self._cohvera_company(company_code)
        if not isinstance(portal_id, str) or not re.fullmatch(r'[A-Za-z0-9_-]{1,128}', portal_id):
            raise ValidationError('Ongeldige Cohvera-projectcode.')
        if type(dry_run) is not bool or (remote_id is not None and (type(remote_id) is not int or remote_id < 1)):
            raise ValidationError('Ongeldige synchronisatie-instellingen.')
        self._cohvera_validate(data)
        if base is not None:
            self._cohvera_validate(base)
        # Serialise creation as well as updates; retry after a lost response reuses the same project.
        self.env.cr.execute('SELECT pg_advisory_xact_lock(%s, hashtext(%s))', [company.id, portal_id])
        scope = self.with_context(active_test=False)
        domain = [('company_id', '=', company.id)]
        record = scope.search(domain + [('cohvera_portal_id', '=', portal_id)], limit=1)
        if remote_id:
            target = scope.search(domain + [('id', '=', remote_id)], limit=1)
            if not target or (record and target != record) or (target.cohvera_portal_id and target.cohvera_portal_id != portal_id):
                raise ValidationError('Project ontbreekt, is niet toegankelijk of heeft een andere koppeling. Herstel de koppeling handmatig.')
            record = target
        if not record and base is not None:
            raise ValidationError('Het gekoppelde Odoo-project ontbreekt. Er wordt geen vervanging aangemaakt.')
        if record:
            record.check_access('write')
            self.env.cr.execute('SELECT id FROM project_project WHERE id = %s FOR UPDATE', [record.id])
            record.invalidate_recordset()
            record.check_access('write')
            if record.company_id != company or (record.cohvera_portal_id and record.cohvera_portal_id != portal_id):
                raise ValidationError('De projectkoppeling is ondertussen gewijzigd. Probeer opnieuw.')
            if not record.active or not record.cohvera_enabled:
                raise ValidationError('Het Odoo-project is gearchiveerd of synchronisatie is uitgeschakeld.')
            current = record._cohvera_snapshot()
            merged, conflicts = merge(base, data, current)
            if conflicts:
                return {'id': record.id, 'state': 'conflict', 'data': current, 'conflicts': conflicts}
            state = 'updated' if merged != current or not record.cohvera_portal_id else 'unchanged'
        else:
            self.check_access('create')
            merged, state = data, 'created'
        if not dry_run and state != 'unchanged':
            vals = dict(name=merged['name'], cohvera_customer=merged['customer'], cohvera_owner=merged['owner'],
                        cohvera_status=merged['status'], cohvera_due_date=merged['dueDate'],
                        cohvera_portal_id=portal_id, cohvera_enabled=True)
            if record:
                record.write(vals)
            else:
                record = self.create(dict(vals, company_id=company.id))
        return {'id': record.id if record else None, 'state': state, 'data': merged, 'conflicts': []}
