import 'reflect-metadata';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { prisma } from '@cohvera/database';
import { CentralMail } from './service';
const envPath=resolve(__dirname,'../../../../.env');if(existsSync(envPath))process.loadEnvFile(envPath);
let stopping=false;
process.on('SIGTERM',()=>{stopping=true});process.on('SIGINT',()=>{stopping=true});
async function run(){
  const service=new CentralMail();const c=service.graph.config;
  console.log(JSON.stringify({component:'central-mail',state:c.enabled?'starting':'disabled'}));
  while(!stopping){
    if(c.enabled){
      try {await service.sync();}catch {console.error('central-mail: sync_unavailable');}
      for(let i=0;i<20&&!stopping;i++){try{if(!await service.sendOne())break;}catch{console.error('central-mail: outbox_unavailable');break;}}
      if(!stopping)try{await service.reconcile();}catch{console.error('central-mail: reconciliation_unavailable');}
    }
    for(let n=0;n<Math.min(c.interval,10)&&!stopping;n++)await new Promise(r=>setTimeout(r,1000));
  }
  await prisma.$disconnect();
}
run().catch(()=>{console.error('central-mail: startup_failed');process.exitCode=1});
