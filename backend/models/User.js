const {Schema} = require ('mongoose');
const User = new Schema({
    name:{type:String, required:true},
    email:{type:String, required:true, unique:true,trim:true},
    password:{type:String, required:true,trim:true},
    role:{type:String,enums:['USER','EDITOR'], required:true}
    active:{type:Boolean,required:true,default:true},
    activeRequestCount:{type:Boolean,required:true,default:true},
    activeRequestCount:{type:Number,required:true,default:0},
    lasTLogin:{type:Date,default:null}
},{collection:'users',}) 
