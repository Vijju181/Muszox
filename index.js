
require("dotenv").config();

const fs = require("fs");
const express = require("express");

const {
Client,
GatewayIntentBits,
EmbedBuilder,
ActionRowBuilder,
ButtonBuilder,
ButtonStyle,
PermissionsBitField
} = require("discord.js");

const {
joinVoiceChannel,
createAudioPlayer,
createAudioResource,
NoSubscriberBehavior,
AudioPlayerStatus,
StreamType,
entersState,
VoiceConnectionStatus
} = require("@discordjs/voice");

const play = require("play-dl");

const app = express();

app.get("/", (req,res)=>res.send("Bot Online"));
app.listen(process.env.PORT || 5000);

const client = new Client({
 intents:[
  GatewayIntentBits.Guilds,
  GatewayIntentBits.GuildMessages,
  GatewayIntentBits.MessageContent,
  GatewayIntentBits.GuildVoiceStates
 ]
});

const PREFIX_FILE = "./prefix.json";

function getPrefix(){
 try{
  return JSON.parse(fs.readFileSync(PREFIX_FILE)).prefix || ".";
 }catch{
  return ".";
 }
}

function setPrefix(p){
 fs.writeFileSync(PREFIX_FILE, JSON.stringify({prefix:p},null,2));
}

const players = new Map();

async function playSong(message, query){

 const member = message.member || message.guild.members.cache.get(message.user.id);

 if(!member.voice.channel){
  return message.reply("❌ Join a voice channel first");
 }

 const vc = member.voice.channel;

 let song = query;

 try{

 if(play.yt_validate(query) !== "video"){
  const results = await play.search(query,{limit:1});

  if(!results.length){
   return message.reply("❌ Song not found");
  }

  song = results[0].url;
 }

 const stream = await play.stream(song, {
  discordPlayerCompatibility:true
 });

 const connection = joinVoiceChannel({
  channelId: vc.id,
  guildId: message.guild.id,
  adapterCreator: message.guild.voiceAdapterCreator,
  selfDeaf: true
 });

 await entersState(connection, VoiceConnectionStatus.Ready, 30000);

 const player = createAudioPlayer({
  behaviors:{
   noSubscriber: NoSubscriberBehavior.Play
  }
 });

 const resource = createAudioResource(stream.stream,{
  inputType: stream.type || StreamType.Arbitrary,
  inlineVolume:true
 });

 resource.volume.setVolume(0.7);

 connection.subscribe(player);

 player.play(resource);

 players.set(message.guild.id,{
  player,
  connection
 });

 const row = new ActionRowBuilder().addComponents(
  new ButtonBuilder()
  .setCustomId("pause")
  .setLabel("Pause")
  .setStyle(ButtonStyle.Secondary),

  new ButtonBuilder()
  .setCustomId("resume")
  .setLabel("Resume")
  .setStyle(ButtonStyle.Success),

  new ButtonBuilder()
  .setCustomId("skip")
  .setLabel("Skip")
  .setStyle(ButtonStyle.Primary),

  new ButtonBuilder()
  .setCustomId("shuffle")
  .setLabel("Shuffle")
  .setStyle(ButtonStyle.Primary),

  new ButtonBuilder()
  .setCustomId("stop")
  .setLabel("Stop")
  .setStyle(ButtonStyle.Danger)
 );

 const embed = new EmbedBuilder()
 .setColor("Blurple")
 .setTitle("🎵 Now Playing")
 .setDescription(`**${query}**`)
 .setFooter({
  text:`Requested by ${message.author?.tag || message.user?.tag}`
 });

 await message.reply({
  embeds:[embed],
  components:[row]
 });

 player.on(AudioPlayerStatus.Idle,()=>{
  try{
   connection.destroy();
  }catch{}
 });

 }catch(err){

 console.log(err);

 return message.reply("❌ Audio backend failed");
 }

}

client.once("ready", async()=>{

 console.log(`${client.user.tag} online`);

 try{

 await client.application.commands.set([
  {
   name:"play",
   description:"Play music",
   options:[
    {
     name:"song",
     description:"Song name",
     type:3,
     required:true
    }
   ]
  },
  {
   name:"help",
   description:"Help command"
  }
 ]);

 }catch(err){
  console.log(err);
 }

});

client.on("interactionCreate", async interaction=>{

 try{

 if(interaction.isButton()){

  const data = players.get(interaction.guild.id);

  if(!data){
   return interaction.reply({
    content:"❌ Nothing playing",
    ephemeral:true
   });
  }

  if(interaction.customId === "pause"){
   data.player.pause();
   return interaction.reply({content:"⏸ Paused",ephemeral:true});
  }

  if(interaction.customId === "resume"){
   data.player.unpause();
   return interaction.reply({content:"▶ Resumed",ephemeral:true});
  }

  if(interaction.customId === "skip"){
   data.player.stop();
   return interaction.reply({content:"⏭ Skipped",ephemeral:true});
  }

  if(interaction.customId === "shuffle"){
   return interaction.reply({content:"🔀 Shuffle",ephemeral:true});
  }

  if(interaction.customId === "stop"){
   data.player.stop();
   data.connection.destroy();
   return interaction.reply({content:"⏹ Stopped",ephemeral:true});
  }

 }

 if(interaction.isChatInputCommand()){

  if(interaction.commandName === "help"){
   return interaction.reply("✅ Slash commands working");
  }

  if(interaction.commandName === "play"){

   const song = interaction.options.getString("song");

   await interaction.deferReply();

   return playSong(interaction, song);
  }

 }

 }catch(err){

 console.log(err);

 try{
  if(!interaction.replied){
   await interaction.reply({
    content:"❌ Interaction failed",
    ephemeral:true
   });
  }
 }catch{}

 }

});

client.on("messageCreate", async message=>{

 if(message.author.bot) return;

 const prefix = getPrefix();

 const mentionRegex = new RegExp(`^<@!?${client.user.id}>`);

 if(mentionRegex.test(message.content)){

  const song = message.content.replace(mentionRegex,"").trim();

  if(!song){
   return message.reply(`Current Prefix: ${prefix}`);
  }

  return playSong(message, song);
 }

 if(!message.content.startsWith(prefix)) return;

 const args = message.content.slice(prefix.length).trim().split(/ +/);

 const cmd = args.shift()?.toLowerCase();

 if(cmd === "prefix"){

  if(!message.member.permissions.has(PermissionsBitField.Flags.Administrator)){
   return;
  }

  const newPrefix = args[0];

  if(!newPrefix) return;

  setPrefix(newPrefix);

  return message.reply(`✅ Prefix changed to ${newPrefix}`);
 }

 if(cmd === "play"){
  return playSong(message, args.join(" "));
 }

 if(cmd === "help"){
  return message.reply(`✅ Current Prefix: ${prefix}`);
 }

});

client.login(process.env.DISCORD_TOKEN);
