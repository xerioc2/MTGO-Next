import {Card} from './models';

/** Presentation of an authorized own-pool row. Pool IDs remain event instance IDs. */
export function limitedCard(card:{id:string;name:string;set:string;number:string;manaCost:string;types:string[];typeLine:string;rules:string[];colors:string[];power?:string;toughness?:string}):Card {
 return {...card,printingId:'xmage:'+card.set.toLowerCase()+':'+card.number,owner:'you',controller:'you',zone:'limited pool',visible:true,tapped:false};
}
