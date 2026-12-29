import 'dotenv/config';
import { db } from '../lib/db';
import { hashPassword } from '../lib/auth';
import { email, password } from '../lib/validation';
const adminEmail=email.parse(process.env.ADMIN_EMAIL), adminPassword=password.parse(process.env.ADMIN_PASSWORD);
if (await db().user.findUnique({where:{email:adminEmail}})) throw new Error('This account already exists. Administrator setup does not silently elevate existing users.');
try {
  const admin=await db().user.create({data:{name:process.env.ADMIN_NAME||'Ysairen Wendy',email:adminEmail,passwordHash:await hashPassword(adminPassword),role:'ADMIN'}});
  await db().auditLog.create({data:{actorId:admin.id,action:'ADMIN_CREATED',entityType:'User',entityId:admin.id}});
  console.log('Administrator created. No credentials have been printed.');
} finally {await db().$disconnect();}
