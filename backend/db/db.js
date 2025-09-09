import mongoose from "mongoose";

console.log(process.env.MONGODB_URL)



//connect mongodb 
function connect(){
    mongoose.connect(process.env.MONGODB_URL)
    .then(()=>{
        console.log("Connected to MOngoDB");
    })
    .catch(err=>{
        console.log(err);
    })
}

export default connect;