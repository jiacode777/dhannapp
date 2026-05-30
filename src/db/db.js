import Dexie from 'dexie';

export const db = new Dexie('LabManagementDB');

db.version(1).stores({
  clients: '++id, name, phone, email, company',
  samples: '++id, sample_id, client_id, sample_name, status, created_at',
  tests: '++id, name, price',
  sample_tests: '++id, sample_id, test_id',
  invoices: '++id, invoice_id, sample_id, total_amount, paid_amount, status',
  payments: '++id, invoice_id, amount, method, date'
});

// Seed initial test types if empty
export const seedDatabase = async () => {
  const testsCount = await db.tests.count();
  if (testsCount === 0) {
    await db.tests.bulkAdd([
      { name: 'Microbial', price: 50 },
      { name: 'Chemical', price: 75 },
      { name: 'Nutritional', price: 100 },
      { name: 'Allergen', price: 120 },
      { name: 'Shelf Life', price: 150 },
      { name: 'Toxin', price: 200 }
    ]);
  }
};
