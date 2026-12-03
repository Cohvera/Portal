import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {RunDetails} from '../app/tools/middleware/odoo/RunDetails';
import {OdooProjectBadge} from '../app/projects/OdooProjectBadge';
test('Odoo preview results show named actions and conflicting fields, escaping project names',()=>{
 const html=renderToStaticMarkup(createElement(RunDetails,{details:[{name:'<script>project</script>',action:'Conflict',fields:['name','dueDate']}]}));
 assert.match(html,/Projectresultaten/);assert.match(html,/Conflict/);assert.match(html,/name, dueDate/);assert.doesNotMatch(html,/<script>/);
 assert.equal(renderToStaticMarkup(createElement(RunDetails,{details:null})), '');
});
test('Odoo projects show their own Enterprise company and numeric destination',()=>{
 for(const [index,code] of ['WARCO','QHOME','TOMME'].entries()){
  const html=renderToStaticMarkup(createElement(OdooProjectBadge,{project:{companyCode:code,odooLink:{companyCode:code,remoteId:41,issue:null,connection:{odooCompanyId:index+1}}}}));
  assert.match(html,/Odoo Enterprise/);assert.match(html,new RegExp(`bedrijf ${index+1}`));assert.match(html,/project 41/);
  assert.match(html,new RegExp(({WARCO:'Warco',QHOME:'Q-Home',TOMME:'Tomme'} as Record<string,string>)[code]));
 }
 assert.equal(renderToStaticMarkup(createElement(OdooProjectBadge,{project:{companyCode:'WARCO'}})),'');
});
