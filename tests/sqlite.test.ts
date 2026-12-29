import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {PrismaClient} from '@prisma/client';
import {PrismaBetterSqlite3} from '@prisma/adapter-better-sqlite3';

test('SQLite migration, JSON features, unique favorites and restart persistence',async()=>{
  const directory=await mkdtemp(path.join(tmpdir(),'autolux-test-'));
  const file=path.join(directory,'test.db');
  const sql=new DatabaseSync(file);
  sql.exec(await readFile(new URL('../prisma/migrations/202612290001_initial/migration.sql',import.meta.url),'utf8'));
  sql.close();
  const connect=()=>new PrismaClient({adapter:new PrismaBetterSqlite3({url:'file:'+file.replaceAll('\\','/')})});
  let client=connect();
  try {
    const user=await client.user.create({data:{name:'Test',email:'sqlite-test@example.com',passwordHash:'test-not-a-login'}});
    const car=await client.vehicle.create({data:{slug:'test-car',brand:'Test',model:'Model',year:2025,price:10000,mileage:100,bodyType:'Sedan',fuelType:'Electric',transmission:'Automatic',condition:'Used',engine:'Electric motor',color:'White',city:'Austin',state:'TX',zip:'78701',location:'Austin, TX',description:'SQLite persistence test',features:['Bluetooth']}});
    assert.deepEqual(car.features,['Bluetooth']);
    await client.favorite.create({data:{userId:user.id,vehicleId:car.id}});
    await assert.rejects(client.favorite.create({data:{userId:user.id,vehicleId:car.id}}));
    await client.$disconnect();client=connect();
    assert.equal(await client.favorite.count(),1);
    assert.equal((await client.vehicle.findUniqueOrThrow({where:{id:car.id}})).slug,'test-car');
  } finally {await client.$disconnect();await rm(directory,{recursive:true,force:true});}
});
