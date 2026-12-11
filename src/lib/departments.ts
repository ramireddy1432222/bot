/**
 * STAND-IN department list, shared by the header's department filter and the
 * department pickers on the KPI and Transaction Register forms. Replace it with
 * the departments API when that is ported.
 */
export const DEPARTMENT_NAMES = [
  'Corporate',
  'Sales',
  'Customer Support & Delivery',
  'Innovation',
  'Human Resources',
  'Products & Innovation',
  'Corporate Strategy & Execution',
  'Accounts',
  'Human Capital Management',
  'Support',
  'Technology and Science',
  'Management',
  'Engineering',
  'Forest',
];

/** A stable id for a department name, e.g. "Customer Support & Delivery" → "customer-support-delivery". */
export const departmentId = (name: string) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
