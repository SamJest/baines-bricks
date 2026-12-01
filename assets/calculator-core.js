(function(root, factory){const api=factory(); if(typeof module==='object'&&module.exports)module.exports=api;else root.BainesCalculator=api;})(typeof globalThis==='object'?globalThis:this,function(){
  const types={single:{label:'Straight garden wall — single brick leaf',bricks:60,service:'garden-boundary-walls'},double:{label:'Straight garden wall — double brick leaf',bricks:120,service:'garden-boundary-walls'},repoint:{label:'Repointing — one face',bricks:null,service:'restoration'}};
  function calculate(input,config={}){
    const t=Object.hasOwn(types,input.type)?types[input.type]:null,l=Number(input.length),h=Number(input.height);
    if(!t||!Number.isFinite(l)||!Number.isFinite(h)||l<0.1||h<0.1||l>100||h>3) return {ok:false};
    const area=l*h,rate=config.types?.[input.type];
    const validRate=!!(config.enabled===true&&typeof config.vatLabel==='string'&&config.vatLabel.trim()&&rate&&typeof rate.low==='number'&&typeof rate.high==='number'&&Number.isFinite(rate.low)&&Number.isFinite(rate.high)&&rate.low>0&&rate.high>=rate.low);
    return {ok:true,type:input.type,label:t.label,service:t.service,length:l,height:h,area,bricks:t.bricks===null?null:Math.ceil(area*t.bricks-1e-9),price:validRate?{low:Math.floor(area*rate.low),high:Math.ceil(area*rate.high),vatLabel:config.vatLabel}:null};
  }
  return {calculate,types};
});
