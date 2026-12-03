const mongoose = require('mongoose')

async function connectDB() {
    try {
        await mongoose.connect(process.env.MONGO_URI)
        console.log("Connected to The Database")
    } catch (error) {
        console.error("Error connecting to the Database", error)
    }
}

module.exports = connectDB;