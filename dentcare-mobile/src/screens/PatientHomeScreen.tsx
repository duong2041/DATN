import { Pressable, Text, View } from 'react-native';
import { useAuth } from '../auth';
import { useNavigation, RouteName } from '../navigation';
import { Page } from '../components';
import { Button, Card, colors, s } from '../ui';
import { RecordsScreen } from './RecordScreen';
const shortcuts: {name:RouteName;label:string;detail:string;icon:string}[] = [
 {name:'services',label:'Dịch vụ',detail:'Tìm hiểu trước khi khám',icon:'✧'},
 {name:'doctors',label:'Bác sĩ',detail:'Đội ngũ chăm sóc bạn',icon:'+'},
 {name:'invoices',label:'Hóa đơn',detail:'Theo dõi chi phí',icon:'▤'},
 {name:'followUps',label:'Tái khám',detail:'Chăm sóc đúng hẹn',icon:'↻'},
];
export function PatientHomeScreen(){
 const {user}=useAuth(); const nav=useNavigation();
 return <Page>
  <View style={{gap:5}}><Text style={s.small}>DENTCARE • CHĂM SÓC NỤ CƯỜI</Text><Text style={s.title}>{user?'Xin chào, '+user.full_name:'Chào bạn!'}</Text><Text style={s.text}>Hôm nay, bạn muốn chăm sóc nụ cười thế nào?</Text></View>
  <View style={s.hero}><View style={s.heroCircle}/><Text style={s.badge}>ĐỒNG HÀNH CÙNG BẠN</Text><Text style={[s.title,{fontSize:30,lineHeight:39,maxWidth:270}]}>Nụ cười khỏe,{'\n'}tự tin mỗi ngày.</Text><Text style={[s.text,{maxWidth:280}]}>Đặt lịch thuận tiện. Theo dõi hồ sơ và quá trình chăm sóc tại một nơi.</Text><Button title="Đặt lịch khám  →" onPress={()=>nav.go({name:'booking'})}/></View>
  <Pressable accessibilityRole="button" accessibilityLabel="Xem chuyên khoa" onPress={()=>nav.go({name:'specializations'})} style={s.careLink}><Text style={{color:colors.teal,fontWeight:'600'}}>Xem chuyên khoa →</Text></Pressable><View style={s.row}><Text style={s.heading}>Tiện ích của bạn</Text><Text style={s.small}>Nhanh & dễ dàng</Text></View>
  <View style={s.quickGrid}>{shortcuts.map(item=><Pressable key={item.name} accessibilityRole="button" accessibilityLabel={item.label} onPress={()=>nav.go({name:item.name})} style={({pressed})=>[s.quickCard,pressed&&{opacity:0.7}]}><View style={s.quickIcon}><Text style={{fontSize:27,color:colors.teal}}>{item.icon}</Text></View><Text style={s.heading}>{item.label}</Text><Text style={s.small}>{item.detail}</Text></Pressable>)}</View>
  <Card><View style={s.row}><Text style={s.heading}>Lịch khám của bạn</Text><Text style={{fontSize:25,color:colors.teal}}>▦</Text></View><Text style={s.text}>{user?'Xem lịch hẹn và thông tin bác sĩ trước khi đến phòng khám.':'Đăng nhập để xem lịch hẹn và theo dõi thông tin khám của riêng bạn.'}</Text><Button title={user?'Xem lịch hẹn':'Đăng nhập / Đăng ký'} onPress={()=>nav.go({name:user?'appointments':'account'})}/></Card>
  <View style={{padding:16,gap:7}}><Text style={[s.heading,{textAlign:'center'}]}>Chăm sóc từ những điều nhỏ</Text><Text style={[s.text,{textAlign:'center'}]}>Duy trì vệ sinh răng miệng hằng ngày và tái khám theo hướng dẫn của bác sĩ.</Text></View>
 </Page>;
}
export function CareHubScreen(){const nav=useNavigation();return <View style={{flex:1}}><View style={{paddingHorizontal:20,paddingTop:16,paddingBottom:8,gap:10}}><Text style={s.heading}>Chăm sóc của tôi</Text><View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>{([{name:'invoices',label:'Hóa đơn'},{name:'prescriptions',label:'Đơn thuốc'},{name:'followUps',label:'Tái khám'}] as {name:RouteName;label:string}[]).map(item=><Pressable key={item.name} accessibilityRole="button" onPress={()=>nav.go({name:item.name})} style={s.careLink}><Text style={{color:colors.teal,fontWeight:'600'}}>{item.label} →</Text></Pressable>)}</View></View><RecordsScreen/></View>;}