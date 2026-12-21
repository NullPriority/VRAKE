/** Public callsigns are display text, never account or replay identities. */
export const maxName=16
export function callsign(value:unknown){
 if(typeof value!=='string'||value.length>64||/[^A-Za-z0-9 _.-]/.test(value))throw Error('Use letters A–Z, numbers, spaces, dots, hyphens or underscores.')
 const name=value.trim().replace(/ +/g,' ')
 if(!/[A-Za-z0-9]/.test(name)||name.length>maxName)throw Error('Enter a name with 1–16 characters and at least one letter or number.')
 return name
}
