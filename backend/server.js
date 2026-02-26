//import express from "express";
//import mongoose from "mongoose";
//import dotenv from "dotenv";
//import cors from "cors";
//import  path from "path";
//import dbconnect from "./config/db.js"
//import accountRoutes from "./routes/accountRoutes.js";
//import contactRoutes from "./routes/contactRoutes.js";
//import userRoutes from "./routes/userRoutes.js"
//import authRoutes from "./routes/authRoutes.js"
//import checkAccountAccess  from './middleware/checkAccountAccess.js'
const express = require("express");
const mongoose = require("mongoose");
const dotenv = require("dotenv");
const cors = require("cors");
const path = require("path");

const dbconnect = require("./config/db");
const accountRoutes = require("./routes/accountRoutes");
const contactRoutes = require("./routes/contactRoutes");
//const userRoutes = require("./routes/userRoutes");
const authRoutes = require("./routes/authRoutes");
const checkAccountAccess = require("./middleware/checkAccountAccess");
dotenv.config();
const app = express();

app.use(cors());
//app.use(express.json());

// increase body size limit
app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ extended: true, limit: "50mb" }));

// Routes
app.use("/api/accounts", accountRoutes);
app.use("/api/contacts", contactRoutes);
//app.use("/api/users", userRoutes);
app.use("/api/auth", authRoutes);
app.use('/accountprofile', express.static('accountprofile'));

// example route
app.get("/api/client/dashboard", checkAccountAccess, (req,res)=>{
   res.json({ message:"Allowed" });
});
// database connect
dbconnect();
const PORT = process.env.PORT || 8080;
app.listen(PORT, () => {
  console.log(`connection is live at port no. ${PORT}`);
});
