import { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
export const colors = { teal:'#087f79', ink:'#183b42', muted:'#60777a', paper:'#f5f9f9', border:'#dfeae7' };
export const s = StyleSheet.create({
 header:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingHorizontal:20,paddingVertical:14,backgroundColor:'white',borderBottomWidth:1,borderColor:'#e4eeeb'},
 brandMark:{width:35,height:35,borderRadius:12,backgroundColor:colors.teal,alignItems:'center',justifyContent:'center'},
 backButton:{minHeight:44,justifyContent:'center',paddingRight:16},
 tabIcon:{width:42,height:30,borderRadius:12,alignItems:'center',justifyContent:'center',marginBottom:4},
 heroCircle:{position:'absolute',right:-55,top:-60,width:200,height:200,borderRadius:100,backgroundColor:'#cfe8de'},
 quickGrid:{flexDirection:'row',flexWrap:'wrap',gap:12},
 quickCard:{flexBasis:'46%',flexGrow:1,padding:17,gap:8,borderRadius:20,backgroundColor:'white',borderWidth:1,borderColor:'#e1ebe8'},
 quickIcon:{width:44,height:44,borderRadius:15,backgroundColor:'#eaf6f1',alignItems:'center',justifyContent:'center',marginBottom:3},
 careLink:{paddingHorizontal:14,paddingVertical:12,borderRadius:12,backgroundColor:'#e2f1ec',minHeight:44},
 page:{flex:1,backgroundColor:colors.paper}, container:{width:'100%',maxWidth:650,alignSelf:'center',padding:20,gap:20,paddingBottom:35},
 brand:{fontSize:27,fontWeight:'800',color:colors.teal},title:{fontSize:29,fontWeight:'700',color:colors.ink,lineHeight:38},heading:{fontSize:18,fontWeight:'700',color:colors.ink},text:{fontSize:14,color:colors.muted,lineHeight:23},small:{fontSize:12,color:colors.muted,lineHeight:20},
 card:{padding:21,borderWidth:1,borderColor:colors.border,borderRadius:17,backgroundColor:'white',gap:11},hero:{backgroundColor:'#e1f2ed',padding:24,borderRadius:24,gap:16,overflow:'hidden'},
 button:{paddingVertical:14,paddingHorizontal:17,backgroundColor:colors.teal,borderRadius:10,alignItems:'center'},buttonText:{color:'white',fontSize:14,fontWeight:'600'},disabled:{opacity:0.5},
 input:{borderWidth:1,borderColor:colors.border,borderRadius:9,padding:13,fontSize:15,color:colors.ink,backgroundColor:'white'},error:{color:'#ac3c3c',backgroundColor:'#fff0f0',padding:14,borderRadius:9,lineHeight:22},
 tabs:{flexDirection:'row',borderTopWidth:1,borderColor:colors.border,backgroundColor:'white'},tab:{flex:1,paddingVertical:8,alignItems:'center'},tabText:{fontSize:11,color:colors.muted},tabActive:{color:colors.teal,fontWeight:'700'},row:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:12},badge:{alignSelf:'flex-start',backgroundColor:'#e8f4ed',paddingVertical:5,paddingHorizontal:10,borderRadius:6,color:colors.teal,fontSize:11},
});
export function Card({children}:{children:ReactNode}) { return <View style={s.card}>{children}</View>; }
export function Button({title,onPress,disabled=false}:{title:string;onPress:()=>void;disabled?:boolean}) {return <Pressable accessibilityRole="button" accessibilityLabel={title} onPress={onPress} disabled={disabled} style={[s.button,disabled && s.disabled]}><Text style={s.buttonText}>{title}</Text></Pressable>;}
export const status:Record<string,string>={pending:'Chờ xác nhận',confirmed:'Đã xác nhận',checked_in:'Đã đến',in_progress:'Đang khám',completed:'Hoàn thành',cancelled:'Đã hủy',no_show:'Không đến',unpaid:'Chưa thanh toán',partial:'Thanh toán một phần',paid:'Đã thanh toán',refunded:'Đã hoàn tiền',planned:'Dự kiến',draft:'Đang cập nhật'};
