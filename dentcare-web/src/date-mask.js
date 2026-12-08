export function maskDate(value) { const digits=value.replace(/\D/g,'').slice(0,8); return [digits.slice(0,2),digits.slice(2,4),digits.slice(4,8)].filter(Boolean).join('/') }
