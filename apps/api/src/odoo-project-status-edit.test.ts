import 'reflect-metadata';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {prisma} from '@cohvera/database';
import {ProjectsController} from './projects';
test('editing an Odoo project retains its existing custom phase without accepting arbitrary new statuses',async t=>{
 const originalFind=prisma.project.findFirst,originalUpdate=prisma.project.update;
 t.after(()=>{prisma.project.findFirst=originalFind;prisma.project.update=originalUpdate;});
 let source='ODOO',writes=0;
 prisma.project.findFirst=(async(args:any)=>{assert.equal(args.where.company.code,'TOMME');return {id:'p',status:'Wacht op klant',externalSource:source};}) as any;
 prisma.project.update=(async(args:any)=>{writes++;return args.data;}) as any;
 const body={name:'Project',owner:'Remko',status:'Wacht op klant',statusColor:'#2563eb',dueDate:null};
 const controller=new ProjectsController();
 assert.equal((await controller.updateProject('TOMME','p',body)).status,'Wacht op klant');
 await assert.rejects(controller.updateProject('TOMME','p',{...body,status:'Arbitrary new status'}));
 source='PLENION';await assert.rejects(controller.updateProject('TOMME','p',body));
 assert.equal(writes,1);
});
