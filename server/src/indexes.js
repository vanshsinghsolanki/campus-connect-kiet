"use strict";

const AlumniInvite = require("./models/alumni-invite");
const Membership = require("./models/membership");
const { Chat, Message } = require("./models/chat");
const Profile = require("./models/profile");
const Session = require("./models/session");

// Provision through a separate maintenance identity. Never remove an existing index.
async function prepareIndexes() {
  for (const model of [Membership, Profile, Session, AlumniInvite, Chat, Message]) await model.createIndexes();
}

async function checkIndexes() {
  for (const model of [Membership, Profile, Session, AlumniInvite, Chat, Message]) {
    const indexes = await model.collection.indexes();
    for (const [key, options] of model.schema.indexes()) {
      const match = indexes.find(index =>
        JSON.stringify(index.key) === JSON.stringify(key) && !index.partialFilterExpression &&
        !index.sparse && (!options.unique || index.unique) &&
        index.expireAfterSeconds === options.expireAfterSeconds);
      if (!match) throw new Error("Database indexes need provisioning.");
    }
  }
}

module.exports = { prepareIndexes, checkIndexes };
