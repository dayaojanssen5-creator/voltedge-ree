// Student release compatibility endpoint: Scan is retired for every account.
// The original solver remains in its separate Git development history.
// Do not authenticate, parse uploaded images, reserve quotas or call AI providers.
export default function handler(_req,res){
  res.setHeader('Cache-Control','no-store, private');
  res.setHeader('X-Content-Type-Options','nosniff');
  return res.status(410).json({
    error:'Scan is no longer available. Use Vault, Train or Quiz to review.',
    code:'SCAN_RETIRED'
  });
}
