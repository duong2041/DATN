'use strict';
const {DataTypes}=require('sequelize');
const sequelize=require('../config/sequelize');
module.exports=sequelize.define('DoctorProfileImage',{
 id:{type:DataTypes.INTEGER,primaryKey:true,autoIncrement:true},
 doctor_id:{type:DataTypes.INTEGER,allowNull:false},
 kind:{type:DataTypes.ENUM('qualification','certificate'),allowNull:false},
 storage_key:{type:DataTypes.STRING(200),allowNull:false,unique:true},
 caption:{type:DataTypes.STRING(255),allowNull:true},
 sort_order:{type:DataTypes.INTEGER,allowNull:false,defaultValue:0}
},{tableName:'doctor_profile_images'});
