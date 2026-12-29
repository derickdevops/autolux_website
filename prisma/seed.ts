import 'dotenv/config';
import { db } from '../lib/db';
if (process.env.ALLOW_DEMO_SEED !== 'true') throw new Error('Set ALLOW_DEMO_SEED=true to explicitly install sample inventory.');
const samples = [
  ['Porsche','911','Carrera',2024,114900,8400,'Coupe','Gasoline','Silver','Houston','TX','77002','3.0L twin-turbo flat-six','RWD',24,'sports'],
  ['BMW','M4','Competition',2024,82900,12500,'Coupe','Gasoline','Blue','Dallas','TX','75201','3.0L twin-turbo inline-six','RWD',22,'bmw'],
  ['Tesla','Model 3','Long Range',2025,42900,6200,'Sedan','Electric','White','Austin','TX','78701','Dual electric motors','AWD',null,'tesla'],
  ['Mercedes-Benz','C-Class','C 300',2023,39900,22400,'Sedan','Gasoline','Black','Miami','FL','33101','2.0L turbo inline-four','RWD',30,'sedan'],
  ['Range Rover','Sport','Dynamic SE',2024,89900,15800,'SUV','Gasoline','Gray','Los Angeles','CA','90012','3.0L turbo inline-six','AWD',22,'suv'],
  ['Ford','Mustang','GT Premium',2024,48900,11200,'Coupe','Gasoline','Red','Atlanta','GA','30303','5.0L V8','RWD',18,'sports'],
  ['Lexus','RX','350 Premium',2024,51900,18100,'SUV','Gasoline','White','Houston','TX','77002','2.4L turbo inline-four','AWD',24,'suv'],
  ['Toyota','Camry','SE',2025,30900,9200,'Sedan','Hybrid','Silver','New York','NY','10001','2.5L hybrid inline-four','FWD',47,'sedan'],
  ['Honda','Civic','Sport',2024,25900,16200,'Sedan','Gasoline','Blue','Dallas','TX','75201','2.0L inline-four','FWD',33,'sedan'],
  ['Chevrolet','Silverado','1500 LT',2024,44900,20300,'Truck','Gasoline','Black','Austin','TX','78701','5.3L V8','4WD',18,'truck'],
  ['Cadillac','Escalade','Premium Luxury',2023,79900,28400,'SUV','Gasoline','Black','Miami','FL','33101','6.2L V8','4WD',16,'suv'],
  ['Jeep','Wrangler','Sahara',2024,45900,13700,'SUV','Gasoline','Green','Atlanta','GA','30303','2.0L turbo inline-four','4WD',22,'suv'],
] as const;
try {
  await db().setting.upsert({ where:{id:'dealership'}, create:{}, update:{} });
  for (const [index, s] of samples.entries()) {
    const [brand,model,trim,year,price,mileage,bodyType,fuelType,color,city,state,zip,engine,drivetrain,mpg,image] = s;
    const slug=`sample-${brand}-${model}-${year}`.toLowerCase().replace(/[^a-z0-9-]/g,'-');
    await db().vehicle.upsert({where:{slug},update:{},create:{slug,brand,model,trim,year,price:price*100,mileage,bodyType,fuelType,color,city,state,zip,location:`${city}, ${state}`,engine,drivetrain,mpg,transmission:'Automatic',condition:'Used',interiorColor:'Black',seats:bodyType==='Coupe'?4:5,status:'AVAILABLE',featured:index<6,demo:true,
      description:`Sample inventory: ${year} ${brand} ${model} ${trim}. An illustrative US-market listing for exploring AutoLux USA. Specifications, price, mileage, and availability are demonstration data, not a verified offer. Photographs are illustrative and may show a different model. Contact the dealership for verified information.`,
      features:['Apple CarPlay','Bluetooth connectivity','Rearview camera','Climate control'],
      images:{create:[{storageKey:`/images/${image}.jpg`,altText:`Illustrative automotive photograph for sample ${brand} ${model} listing`,sortOrder:0}]},
    }});
  }
  console.log('12 sample vehicles installed. Existing listings were not overwritten. No users or sales were fabricated.');
} finally { await db().$disconnect(); }
