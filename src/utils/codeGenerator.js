// Auto-generate unique codes for master data

export async function generateItemCode(existingItems = []) {
  const prefix = 'ITM';
  const existingCodes = existingItems.map((item) => item.code).filter(Boolean);
  let counter = 1;
  let code = `${prefix}-${String(counter).padStart(4, '0')}`;
  
  while (existingCodes.includes(code)) {
    counter++;
    code = `${prefix}-${String(counter).padStart(4, '0')}`;
  }
  
  return code;
}

export async function generateVendorCode(existingVendors = []) {
  const prefix = 'V';
  const existingCodes = existingVendors.map((vendor) => vendor.code).filter(Boolean);
  let counter = 1;
  let code = `${prefix}${String(counter).padStart(3, '0')}`;
  
  while (existingCodes.includes(code)) {
    counter++;
    code = `${prefix}${String(counter).padStart(3, '0')}`;
  }
  
  return code;
}

export async function generateDepartmentCode(existingDepartments = []) {
  const prefix = 'DEPT';
  const existingCodes = existingDepartments.map((dept) => dept.code).filter(Boolean);
  let counter = 1;
  let code = `${prefix}-${String(counter).padStart(3, '0')}`;
  
  while (existingCodes.includes(code)) {
    counter++;
    code = `${prefix}-${String(counter).padStart(3, '0')}`;
  }
  
  return code;
}

export async function generatePONumber(existingPOs = []) {
  const year = new Date().getFullYear();
  const prefix = `PO-${year}`;
  const existingCodes = existingPOs.map((po) => po.po_number).filter(Boolean);
  let counter = 1;
  let code = `${prefix}-${String(counter).padStart(3, '0')}`;
  
  while (existingCodes.includes(code)) {
    counter++;
    code = `${prefix}-${String(counter).padStart(3, '0')}`;
  }
  
  return code;
}

export async function generateChallanNumber(existingChallans = []) {
  const year = new Date().getFullYear();
  const prefix = `CH-${year}`;
  const existingCodes = existingChallans.map((ch) => ch.challan_number).filter(Boolean);
  let counter = 1;
  let code = `${prefix}-${String(counter).padStart(3, '0')}`;
  
  while (existingCodes.includes(code)) {
    counter++;
    code = `${prefix}-${String(counter).padStart(3, '0')}`;
  }
  
  return code;
}

export async function generateBillNumber(existingBills = []) {
  const year = new Date().getFullYear();
  const prefix = `BILL-${year}`;
  const existingCodes = existingBills.map((bill) => bill.bill_number).filter(Boolean);
  let counter = 1;
  let code = `${prefix}-${String(counter).padStart(3, '0')}`;
  
  while (existingCodes.includes(code)) {
    counter++;
    code = `${prefix}-${String(counter).padStart(3, '0')}`;
  }
  
  return code;
}

export async function generateIssueNumber(existingIssues = []) {
  const year = new Date().getFullYear();
  const prefix = `ISS-${year}`;
  const existingCodes = existingIssues.map((issue) => issue.issue_number).filter(Boolean);
  let counter = 1;
  let code = `${prefix}-${String(counter).padStart(3, '0')}`;
  
  while (existingCodes.includes(code)) {
    counter++;
    code = `${prefix}-${String(counter).padStart(3, '0')}`;
  }
  
  return code;
}

