
"use strict";

const { onCall, HttpsError } = require("firebase-functions/v2/https");
const { initializeApp } = require("firebase-admin/app");
const { getFirestore, FieldValue } = require("firebase-admin/firestore");
const { randomInt, randomUUID } = require("crypto");

initializeApp();

const db = getFirestore();

const GAME_RULES = {
  dice: {
    bet: 10,
    transactionType: "Dice Win",
    play: (input) => {
      const picked = Number(input.picked);
      if (!Number.isInteger(picked) || picked < 1 || picked > 6) {
        throw new HttpsError("invalid-argument", "Choose a number from 1 to 6.");
      }

      const result = randomInt(1, 7);
      return {
        result,
        win: result === picked ? 50 : 0,
        title: "Dice Game"
      };
    }
  },

  coinflip: {
    bet: 10,
    transactionType: "Coin Flip Win",
    play: (input) => {
      const picked = input.picked;
      if (picked !== "head" && picked !== "tail") {
        throw new HttpsError("invalid-argument", "Choose head or tail.");
      }

      const result = randomInt(0, 2) === 0 ? "head" : "tail";
      return {
        result,
        win: result === picked ? 20 : 0,
        title: "Coin Flip"
      };
    }
  },

  luckynumber: {
    bet: 10,
    transactionType: "Lucky Number Win",
    play: (input) => {
      const picked = Number(input.picked);
      if (!Number.isInteger(picked) || picked < 1 || picked > 10) {
        throw new HttpsError("invalid-argument", "Choose a number from 1 to 10.");
      }

      const result = randomInt(1, 11);
      return {
        result,
        win: result === picked ? 80 : 0,
        title: "Lucky Number"
      };
    }
  },

  wheel: {
    bet: 10,
    transactionType: "Wheel Win",
    play: () => {
      const prizes = [100, 5, 20, 0, 50, 10, 30, 2];
      const result = randomInt(0, prizes.length);
      return {
        result,
        win: prizes[result],
        title: "Lucky Wheel"
      };
    }
  },

  card: {
    bet: 10,
    transactionType: "Card Win",
    play: (input) => {
      const picked = Number(input.picked);
      if (!Number.isInteger(picked) || picked < 0 || picked > 2) {
        throw new HttpsError("invalid-argument", "Choose one of the three cards.");
      }

      const deck = [
        { name: "Ace", reward: 100 },
        { name: "King", reward: 30 },
        { name: "Queen", reward: 30 },
        { name: "Jack", reward: 0 },
        { name: "Seven", reward: 0 },
        { name: "Nine", reward: 0 }
      ];

      for (let i = deck.length - 1; i > 0; i--) {
        const j = randomInt(0, i + 1);
        [deck[i], deck[j]] = [deck[j], deck[i]];
      }

      const cards = deck.slice(0, 3);
      return {
        result: cards,
        win: cards[picked].reward,
        title: "Card Game"
      };
    }
  },

  slot: {
    bet: 10,
    transactionType: "Slot Win",
    play: () => {
      const symbols = ["🍒", "🍋", "⭐", "💎", "7️⃣", "🔔", "🍇", "💰"];
      const result = [
        symbols[randomInt(0, symbols.length)],
        symbols[randomInt(0, symbols.length)],
        symbols[randomInt(0, symbols.length)]
      ];

      let win = 0;

      if (result[0] === result[1] && result[1] === result[2]) {
        if (result[0] === "💎") win = 200;
        else if (result[0] === "7️⃣") win = 100;
        else win = 40;
      } else if (
        result[0] === result[1] ||
        result[1] === result[2] ||
        result[0] === result[2]
      ) {
        win = 8;
      }

      return {
        result,
        win,
        title: "Slot Game"
      };
    }
  }
};

function validateRequestId(value) {
  if (
    typeof value !== "string" ||
    !/^[a-zA-Z0-9_-]{16,80}$/.test(value)
  ) {
    throw new HttpsError(
      "invalid-argument",
      "A valid unique requestId is required."
    );
  }

  return value;
}

function validateGameId(value) {
  const allowed = Object.keys(GAME_RULES);

  if (typeof value !== "string" || !allowed.includes(value)) {
    throw new HttpsError("invalid-argument", "Unsupported game.");
  }

  return value;
}

exports.playGame = onCall(
  {
    region: "asia-southeast1",
    enforceAppCheck: false
  },
  async (request) => {
    if (!request.auth) {
      throw new HttpsError("unauthenticated", "Please login first.");
    }

    if (request.auth.token.email_verified !== true) {
      throw new HttpsError(
        "permission-denied",
        "Please verify your email before playing."
      );
    }

    const uid = request.auth.uid;
    const gameId = validateGameId(request.data?.gameId);
    const requestId = validateRequestId(request.data?.requestId);
    const rules = GAME_RULES[gameId];

    const userRef = db.collection("users").doc(uid);
    const gameRef = db.collection("games").doc(gameId);
    const transactionRef = userRef
      .collection("transactions")
      .doc(requestId);

    const gameSnapshot = await gameRef.get();

    if (!gameSnapshot.exists || gameSnapshot.data().isActive !== true) {
      throw new HttpsError(
        "failed-precondition",
        "This game is not currently available."
      );
    }

    const gameConfig = gameSnapshot.data();
    const maxReward = Number(
      gameConfig.maxReward ?? gameConfig.reward ?? 0
    );

    if (!Number.isSafeInteger(maxReward) || maxReward < 0) {
      throw new HttpsError(
        "failed-precondition",
        "The game reward configuration is invalid."
      );
    }

    const outcome = rules.play(request.data || {});
    const win = Math.min(outcome.win, maxReward);

    const result = await db.runTransaction(async (transaction) => {
      const previous = await transaction.get(transactionRef);

      if (previous.exists) {
        return {
          alreadyProcessed: true,
          ...previous.data()
        };
      }

      const userSnapshot = await transaction.get(userRef);

      if (!userSnapshot.exists) {
        throw new HttpsError("failed-precondition", "Player profile not found.");
      }

      const user = userSnapshot.data();

      if (user.isBlocked === true || user.isActive === false) {
        throw new HttpsError(
          "permission-denied",
          "This account is not allowed to play."
        );
      }

      const balance = Number(user.coins ?? 0);

      if (!Number.isSafeInteger(balance) || balance < rules.bet) {
        throw new HttpsError("failed-precondition", "Not enough coins.");
      }

      const newBalance = balance - rules.bet + win;

      if (!Number.isSafeInteger(newBalance) || newBalance < 0) {
        throw new HttpsError("internal", "Invalid balance calculation.");
      }

      const record = {
        userId: uid,
        gameId,
        title: outcome.title,
        type: rules.transactionType,
        bet: rules.bet,
        coins: win,
        netCoins: win - rules.bet,
        result: outcome.result,
        createdAt: FieldValue.serverTimestamp()
      };

      transaction.update(userRef, {
        coins: newBalance,
        updatedAt: FieldValue.serverTimestamp()
      });

      transaction.set(transactionRef, record);

      return {
        alreadyProcessed: false,
        balance: newBalance,
        bet: rules.bet,
        win,
        netCoins: win - rules.bet,
        result: outcome.result
      };
    });

    return result;
  }
);

exports.createGameRequestId = onCall(
  {
    region: "asia-southeast1",
    enforceAppCheck: false
  },
  async (request) => {
    if (!request.auth) {
      throw new HttpsError("unauthenticated", "Please login first.");
    }

    return { requestId: randomUUID() };
  }
);
