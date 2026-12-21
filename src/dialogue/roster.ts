// This order is shared by service, animation and speech. Keep the classic
// four first so Lowerworks and saved dispatches retain their identities.
export const riders=['Nori','Kei','Mina','Sato','Vera','Oz','Kit','Dex','Inez','Bo','Sasha','Rafi'] as const
export type RiderName=typeof riders[number]
export const drivers=['Poppy','Gus','Dot','Kip','Velvet','Brick','Pip','Mara'] as const
export type DriverName=typeof drivers[number]
