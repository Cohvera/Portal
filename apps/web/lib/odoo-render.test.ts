import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {RunDetails} from '../app/tools/middleware/odoo/RunDetails';
test('Odoo preview results show named actions and conflicting fields, escaping project names',()=>{
 const html=renderToStaticMarkup(createElement(RunDetails,{details:[{name:'<script>project</script>',action:'Conflict',fields:['name','dueDate']}]}));
 assert.match(html,/Projectresultaten/);assert.match(html,/Conflict/);assert.match(html,/name, dueDate/);assert.doesNotMatch(html,/<script>/);
 assert.equal(renderToStaticMarkup(createElement(RunDetails,{details:null})), '');
});
