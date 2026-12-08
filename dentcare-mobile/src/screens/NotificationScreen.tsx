import {useNavigation} from '../navigation';
import {NotificationPreferences} from './FollowUpScreen';
import { useState } from 'react';
import { Text } from 'react-native';
import { request } from '../api';
import { date, useLoad } from '../hooks';
import { Feedback, LoadState, Page, Pager, Title } from '../components';
import { Button, Card, s } from '../ui';
import type {Notification} from '../types';
export function NotificationsScreen(){const nav=useNavigation();const[page,setPage]=useState(1),[error,setError]=useState(''),[busy,setBusy]=useState(false);const q=useLoad<{notifications:Notification[];unreadCount:number}>('/notifications?page='+page+'&limit=10',10000);const unread=q.data?.data.unreadCount || 0;
 async function read(id?:number){setBusy(true);setError('');try{await request('/notifications/'+(id?id+'/read':'read-all'),'PATCH');q.reload();}catch(e){setError((e as Error).message);}finally{setBusy(false);}}
 return <Page refreshing={q.loading} onRefresh={q.reload}><Title>Thông báo của tôi</Title><Button title="Làm mới thông báo" onPress={q.reload}/><Button title="Chỉ định tái khám của tôi" onPress={()=>nav.go({name:"followUps"})}/><NotificationPreferences/><Text style={s.text}>{unread} thông báo chưa đọc</Text><Feedback error={error}/><Button title="Đánh dấu tất cả đã đọc" disabled={busy || !unread} onPress={()=>read()}/><LoadState query={q} empty={!q.data?.data.notifications.length}>{q.data?.data.notifications.map(n=><Card key={n.id}>{!n.is_read && <Text style={s.badge}>Mới</Text>}<Text style={s.heading}>{n.title}</Text><Text style={s.text}>{n.message}</Text><Button title="Xem nội dung liên quan" onPress={()=>nav.go(n.reference_type==='follow_up_order'?{name:'followUps'}:n.reference_type==='appointment'?{name:'appointment',id:n.reference_id}:{name:'account'})}/><Text style={s.small}>{date(n.createdAt)}</Text>{!n.is_read && <Button title="Đánh dấu đã đọc" disabled={busy} onPress={()=>read(n.id)}/>}</Card>)}</LoadState><Pager page={page} total={q.data?.meta?.totalPages} setPage={setPage}/></Page>;
}
