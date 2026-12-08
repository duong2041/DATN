import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, BackHandler, Pressable, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { AuthProvider, useAuth } from './src/auth';
import { NavigationContext, Route, RouteName } from './src/navigation';
import { colors, s } from './src/ui';
import { SpecializationsScreen, ServicesScreen, DoctorsScreen } from './src/screens/CatalogScreen';
import { PatientHomeScreen, CareHubScreen } from './src/screens/PatientHomeScreen';
import { AccountScreen, AuthScreen } from './src/screens/AccountScreen';
import { AppointmentsScreen, BookingScreen } from './src/screens/AppointmentScreen';
import { RecordsScreen } from './src/screens/RecordScreen';
import { InvoicesScreen } from './src/screens/InvoiceScreen';
import { NotificationsScreen } from './src/screens/NotificationScreen';
import { FollowUpScreen } from './src/screens/FollowUpScreen';
const publicRoutes: RouteName[] = ['home','specializations','services','service','doctors','doctor'];
const tabs: {name: RouteName; label: string; icon: string}[] = [
 {name:'home',label:'Trang chủ',icon:'⌂'}, {name:'appointments',label:'Lịch hẹn',icon:'▦'},
 {name:'records',label:'Hồ sơ',icon:'▤'}, {name:'notifications',label:'Thông báo',icon:'♧'},
 {name:'account',label:'Tài khoản',icon:'○'},
];
function Content({route}:{route:Route}) {
 switch(route.name) {
  case 'home': return <PatientHomeScreen/>;
  case 'specializations': return <SpecializationsScreen/>;
  case 'services': return <ServicesScreen specializationId={route.specializationId}/>;
  case 'service': return <ServicesScreen id={route.id}/>;
  case 'doctors': return <DoctorsScreen/>;
  case 'doctor': return <DoctorsScreen id={route.id}/>;
  case 'booking': return <BookingScreen followUpId={route.followUpId} serviceId={route.serviceId} doctorId={route.doctorId}/>;
  case 'appointments': return <AppointmentsScreen/>;
  case 'appointment': return <AppointmentsScreen id={route.id}/>;
  case 'records': return <CareHubScreen/>;
  case 'record': return <RecordsScreen id={route.id}/>;
  case 'prescriptions': return <RecordsScreen prescriptions/>;
  case 'invoices': return <InvoicesScreen/>;
  case 'invoice': return <InvoicesScreen id={route.id}/>;
  case 'followUps': return <FollowUpScreen/>;
  case 'notifications': return <NotificationsScreen/>;
  case 'account': return <AccountScreen/>;
  default: return <PatientHomeScreen/>;
 }
}
function DentCare() {
 const {user,loading}=useAuth();
 const [stack,setStack]=useState<Route[]>([{name:'home'}]);
 const route=stack[stack.length-1];
 const go=useCallback((next:Route,replace=false)=>setStack(items=>replace?[...items.slice(0,-1),next]:[...items,next]),[]);
 const back=useCallback(()=>setStack(items=>items.length>1?items.slice(0,-1):items),[]);
 useEffect(()=>{const sub=BackHandler.addEventListener('hardwareBackPress',()=>{if(stack.length<=1)return false;back();return true;});return()=>sub.remove();},[stack.length,back]);
 const selected=publicRoutes.includes(route.name)?'home':['booking','appointments','appointment'].includes(route.name)?'appointments':['records','record','prescriptions','invoices','invoice','followUps'].includes(route.name)?'records':route.name;
 return <NavigationContext.Provider value={{go,back}}><SafeAreaView style={s.page}>
  <StatusBar style="dark"/>
  <View style={s.header}>
   {stack.length>1 ? <Pressable accessibilityRole="button" accessibilityLabel="Quay lại" onPress={back} style={s.backButton}><Text style={{color:colors.teal,fontWeight:'600'}}>← Quay lại</Text></Pressable> : <View style={s.row}><View style={s.brandMark}><Text style={{color:'white',fontWeight:'800',fontSize:21}}>D</Text></View><Text style={s.brand}>DentCare</Text></View>}
   <Text style={s.small}>Nụ cười của bạn</Text>
  </View>
  {loading ? <View style={{flex:1,justifyContent:'center'}}><ActivityIndicator accessibilityLabel="Đang tải tài khoản" color={colors.teal}/></View> : !user && !publicRoutes.includes(route.name) ? <AuthScreen/> : <Content key={route.name+':'+(route.id||'')+':'+(user?.id||'guest')} route={route}/>}
  <View style={s.tabs}>{tabs.map(tab=><Pressable key={tab.name} accessibilityRole="tab" accessibilityState={{selected:selected===tab.name}} accessibilityLabel={tab.label} onPress={()=>setStack([{name:tab.name}])} style={s.tab}><View style={[s.tabIcon,selected===tab.name&&{backgroundColor:'#dcefeb'}]}><Text style={{fontSize:24,color:selected===tab.name?colors.teal:colors.muted}}>{tab.icon}</Text></View><Text style={[s.tabText,selected===tab.name&&s.tabActive]}>{tab.label}</Text></Pressable>)}</View>
 </SafeAreaView></NavigationContext.Provider>;
}
export default function App(){return <SafeAreaProvider><AuthProvider><DentCare/></AuthProvider></SafeAreaProvider>;}