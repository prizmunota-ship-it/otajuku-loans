import {load} from './report-masterplan-auto.mjs?v=15.36';
self.onmessage=async({data})=>{
 const {m,options}=data;
 try{
  const state=await load(m,s=>self.postMessage({type:'progress',state:s}),options);
  self.postMessage({type:'complete',state});
 }catch(e){self.postMessage({type:'failed',message:e.message});}
};
