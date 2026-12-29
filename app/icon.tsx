import { ImageResponse } from 'next/og';
export const size={width:64,height:64};
export const contentType='image/png';
export default function Icon(){return new ImageResponse(<div style={{width:64,height:64,display:'flex',alignItems:'center',justifyContent:'center',background:'#09090B',color:'#FF6B35',fontSize:34,fontWeight:700}}>A</div>,size);}
