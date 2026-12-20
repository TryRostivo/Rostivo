export const pipeline = [
  [
    'Wallet',
    'Hyperliquid fills, funding and hourly position marks feed the score. Linked subaccounts count together.',
  ],
  [
    'Scorer',
    'Daily returns and consistency earn points. Drawdown and liquidations cost points. A captain’s score counts 1.5×.',
  ],
  ['Root', 'Elysium’s proposed rules require three of five signatures and a 24-hour challenge period.'],
];
export const formats = [
  [
    'Pick Five',
    'Choose five different traders for up to 100 credits. Select the crown beside your captain. Other teams can pick the same traders. Use Lock lineup to save a private commitment on this device.',
    'draft',
  ],
  [
    'Snake draft',
    'Create a private room for 4 to 12 managers. This browser fills the other seats. The order reverses every round. You have 60 seconds per pick, then the highest-ranked available trader fills that slot. Draft five starters and one reserve with no salary cap. The reserve covers the first inactive starter.',
    'leagues',
  ],
  [
    'Head-to-head',
    'Each side gets five traders, a captain and 100 credits. Lock and reveal to compare with the local rival. A shared challenge link includes the sender’s picks and captain. Anyone with the link can read them. It never includes the private entry file.',
    'leagues/head-to-head',
  ],
] as const;

export const topics = [
  {
    title: 'Using Rostivo',
    items: [
      [
        'What can I do here?',
        'Build a lineup, run a private draft, compare scores and check a score receipt. Rostivo uses a fixed set of 250 local trader records. Team settings, picks and order plans stay in this browser. There is no wallet connection, live price feed or prize claim here.',
      ],
      [
        'When can I draft?',
        'All times are UTC. The pool freezes Thursday at 00:00 and the league draft opens at 12:00. Entries lock Monday at 00:00 for seven days of scoring. Draft shows the upcoming week. Overview and Scores use the current week’s data. You can prepare and lock a lineup locally before the league opens. Changing it updates the scores shown for your team.',
      ],
      [
        'What happens when I lock my lineup?',
        'This browser saves a commitment made from the league, entrant, five wallets, captain index and a random 32-byte salt. Unlocking clears it. At Monday’s deadline the local lock expires and the picks carry over to the next draft. The entry file contains the salt. Keep it private. Network entry and reveal require the league service.',
      ],
      [
        'How can I save or share my results?',
        'Use Export lineup on Overview or download a receipt from Scores. A challenge link shares only lineup IDs and the captain. Room progress, bookmarks, plans and preferences stay on this device. Clearing site data removes them.',
      ],
    ],
  },
  {
    title: 'Traders and points',
    items: [
      [
        'Which traders qualify?',
        'The weekly pool targets up to 250 public Hyperliquid traders. Eligible standard accounts need 90 days of history, at least 12 active days and 40 to 6,000 fills over 28 days. At least half their perpetual volume must be in eligible markets. They need $10,000 in equity at the freeze and a monthly low of at least $5,000. Subaccounts count together. The pool excludes opted-out or banned addresses, vaults, agents and market makers.',
      ],
      [
        'How are prices and badges set?',
        'Traders cost 6 to 44 credits based on four finalized weeks and the previous week’s revealed pick rate at the freeze. Veteran means at least 365 days of history, drawdown below 30% over that period and positive results over the last 182 days. Pro is a separate, voluntary identity claim. Neither badge predicts returns.',
      ],
      [
        'How does a trader earn points?',
        'Each percentage point of daily return on eligible Hyperliquid crypto perpetuals is worth 10 points, capped at ±100 per day. The calculation includes fees, funding and changes in open positions. The starting capital base is at least $10,000. Deposits count against gains that day and losses from the next day. Withdrawals never lower the base.',
      ],
      [
        'How does the consistency bonus work?',
        'A day is active with an eligible fill or opening exposure of at least 5% of the capital base. After three active days, each active day up at least 0.10% adds 20 points. Five or more such days earn another 60 if every day finishes strictly above −3%.',
      ],
      [
        'What reduces a score?',
        'Each percentage point of hourly peak-to-trough drawdown above 5% costs 15 points. Liquidation fills within ten minutes of the previous one count as one event. Each event costs 150 points. Each penalty is capped separately at 300. An inactive trader scores zero. Other weekly scores are limited to −500 through 900 before the captain multiplier.',
      ],
      [
        'What does the roster chart show?',
        'The chart shows either Friday through Sunday or all seven days of the same weekly data for your lineup and captain. Each point shows the total through that day. The chart spreads drawdown across the week and counts liquidations on Sunday because the local records only contain weekly totals for those penalties. The final point uses the full weekly formula.',
      ],
      [
        'How is a winner decided?',
        'Add the five scores, counting the captain at 1.5× for both gains and losses. Ties go to the higher captain score, then the cheaper lineup, then the earlier entry. Rankings show individual traders before the multiplier. Roster totals include it.',
      ],
    ],
  },
  {
    title: 'Verification and settlement',
    items: [
      [
        'What does Verify score check?',
        'It rebuilds a path from a trader’s score to the local Merkle root. A match confirms that the score is in this data set. It does not authenticate an external feed or prove that network attesters signed anything. Download the receipt to inspect the leaf, proof and root.',
      ],
      [
        'What runs on Elysium?',
        'The league protocol assigns entries, reveals, weekly score roots, rankings and prize claims to Elysium. Hyperliquid provides the public trading data. The draft service has six hours from lock to reveal entries. Players can also reveal their original entry before scoring ends. This site submits no transactions.',
      ],
      [
        'When are scores final?',
        'The proposed league schedule calls for hourly provisional scores. At least three of five attesters must sign the weekly root, due by 06:00 UTC the Monday after scoring. A 24-hour challenge window starts on posting. Ranking follows finality. The dashboard uses a local data set and does not poll those services.',
      ],
      [
        'How does a challenge work?',
        'A disputed result needs a bond and evidence from recomputing the score. Four of the same five attesters must resolve it. A correction restarts the window for 12 hours. If the dispute is still unresolved after 72 hours, the week is void.',
      ],
      [
        'What does it cost to play?',
        'Pick Five is free. You can create a local room or compare a lineup without a deposit or token. Under the proposed rules, free league prizes are set before entry opens. Optional membership tiers affect fees, extra feed slots and access to additional leagues. They never change points or alert priority. No fees are collected here.',
      ],
      [
        'Where do protocol fees go?',
        'The proposed split allocates 25% to verified Pro traders by eligible pick count, 55% to operations, 10% to the treasury, 5% to the community prize vault and 5% to a utility-token buyback and burn. These percentages apply to collected fees, not to the order amount.',
      ],
    ],
  },
  {
    title: 'Tap-in',
    items: [
      [
        'What can I do in Tap-in?',
        'Turn on alerts for a selected trader, review a move, save or close a plan and export the plan history. Only Veterans start with alerts on. A local plan never signs a transaction, places a stop or sends an order.',
      ],
      [
        'How is a plan sized?',
        'The budget is split evenly across traders with alerts on. Each slice uses the trader’s exposure ratio up to your leverage cap. The maximum budget is $10,000, leverage is limited to 10× and one plan is capped at $2,500. The default 3× cap and enabled stop give a $13 opening minimum. With stops off the minimum is $20. Smaller plans are rejected. You can have one open plan per asset, within your total budget times leverage.',
      ],
      [
        'What does the ten-minute clock mean?',
        'It is the review window for a group of local moves. Closed plans remain in history. The trading protocol separately requires confirmation on each order, checks the source fill and rejects openings over ten minutes old or more than 1% worse at the default price guard. The dashboard does not check exchange prices.',
      ],
      [
        'What fees and risks apply?',
        'Plans show a 0.05% estimated opening builder fee before any tier adjustment. No funds move. On an exchange a stop may fill beyond its trigger. You can lose the entire trading balance. A trader’s past performance does not predict future results.',
      ],
    ],
  },
] as const;
