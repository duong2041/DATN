export function splitAddress(address,provinces) {
 const value=address.trim()
 const province=provinces.find(p=>value.endsWith(', '+p.name))
 if(province){
  const rest=value.slice(0,-province.name.length-2)
  const ward=province.wards.find(w=>rest===w.name || rest.endsWith(', '+w.name))
  if(ward)return {provinceCode:province.code,wardCode:ward.code,detail:rest===ward.name?'':rest.slice(0,-ward.name.length-2),structured:true}
 }
 return {provinceCode:'',wardCode:'',detail:address,structured:false}
}
export function joinAddress(detail,ward,province){return [detail.trim(),ward?.name,province?.name].filter(Boolean).join(', ')}