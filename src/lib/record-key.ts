export function generateRecordKey(
  companyName: string,
  positionTitle: string,
  directApplicationUrl: string
): string {
  const sanitize = (val: string) => val.toLowerCase().replace(/[^a-z0-9]/g, '');
  const cleanCompany = sanitize(companyName) || 'company';
  const cleanTitle = sanitize(positionTitle) || 'role';
  const cleanUrlSlice = sanitize(directApplicationUrl.trim().slice(-10)) || 'ref';
  return `${cleanCompany}_${cleanTitle}_${cleanUrlSlice}`;
}
