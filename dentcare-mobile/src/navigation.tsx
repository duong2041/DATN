import { createContext, useContext } from 'react';
export type RouteName='followUps'|'doctorSchedules'|'home'|'specializations'|'services'|'service'|'doctors'|'doctor'|'booking'|'appointments'|'appointment'|'records'|'record'|'prescriptions'|'invoices'|'invoice'|'notifications'|'account';
export type Route={name:RouteName;id?:number;followUpId?:number;serviceId?:number;doctorId?:number;specializationId?:number};
export type Navigation={go:(route:Route,replace?:boolean)=>void;back:()=>void};
export const NavigationContext=createContext<Navigation|null>(null);
export function useNavigation(){const nav=useContext(NavigationContext);if(!nav)throw Error('Navigation missing');return nav;}
