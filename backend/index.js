//require -> import a module
const express = require('express');
//create an express application
dotenv.config();
const app = express();

app.get('/health',(req,res)=>{
    res.send('Server is up and running healthy');
});

app.listen(3000,()=>{
    console.log('Server is running on port 3000');
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
});