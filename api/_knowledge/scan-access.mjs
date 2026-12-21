// Scan is retired in the student workspace release, including owner sessions.
// Preserve the solver implementation in its previous branch for future development.
export const scanRoleAllowed=function scanRoleAllowed(){return false;};
export async function requireScanOwner(){return false;}
