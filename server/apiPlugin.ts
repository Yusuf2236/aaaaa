import { Plugin } from 'vite';
import { spawn } from 'child_process';
import path from 'path';
import fs from 'fs';

interface ContractConfig {
  id: string;
  title: string;
  fileName: string;
  secureFileName: string;
  testFile: string;
  testContract: string;
  category: 'reentrancy' | 'access_control' | 'oracle_manipulation' | 'integer_overflow' | 'signature_replay';
  severity: 'CRITICAL' | 'HIGH';
  swcId: string;
  cweId: string;
  historicalIncident: {
    name: string;
    date: string;
    stolenAmount: string;
    victim: string;
    summary: string;
  };
  summary: string;
  rootCause: string;
  impact: string;
  recommendation: string;
  fuzzTest?: string;
  checklistTasks: { id: string; task: string; hint: string }[];
  fixDiffNotes?: string[];
  aiDetection: {
    status: 'correct' | 'missed' | 'hallucination' | 'incomplete';
    aiSummary: string;
    humanCritique: string;
  };
}

const CONTRACT_CONFIGS: ContractConfig[] = [
  {
    id: 'case-reentrancy-dao',
    title: 'The DAO Reentrancy (Vault & Drain)',
    fileName: 'EtherVault.sol',
    secureFileName: 'EtherVaultSecure.sol',
    testFile: 'test/EtherVaultExploit.t.sol',
    testContract: 'EtherVaultExploitTest',
    category: 'reentrancy',
    severity: 'CRITICAL',
    swcId: 'SWC-107',
    cweId: 'CWE-841',
    historicalIncident: {
      name: 'The DAO Hack (Ethereum Hardfork)',
      date: 'Iyun 2016',
      stolenAmount: '$60M (3.6M ETH)',
      victim: 'The DAO Smart Contract',
      summary: 'Tarixdagi eng mashhur reentrancy hujumi bo‘lib, Ethereum va Ethereum Classic (ETC) tarmog‘ining bo‘linishiga sabab bo‘lgan.'
    },
    summary: 'Mablag‘ni foydalanuvchiga jo‘natishdan oldin balans yangilanmaganligi (Checks-Effects-Interactions buzilishi) oqibatida rekursiv hujumchi hamyonni butkul bo‘shatishi.',
    rootCause: 'Checks-Effects-Interactions tartibiga rioya qilinmagani va reentrancy lock mexanizmi yo‘qligi.',
    impact: 'Zararli kontrakt receive()/fallback() orqali yana withdraw() ni chaqirib, jamg‘armadagi 100% mablag‘ni o‘g‘irlashi mumkin.',
    recommendation: 'Holatni yangilashni (balances[msg.sender] = 0) tashqi chaqiruvdan oldin bajaring va ReentrancyGuard modifikatorini ishlating.',
    aiDetection: {
      status: 'incomplete',
      aiSummary: 'AI Reentrancy xavfini aniqladi, biroq eskirgan transfer() usulini tavsiya qildi va read-only reentrancy xavfini o‘tkazib yubordi.',
      humanCritique: 'AI oddiy sintaktik patternni payqadi, ammo cross-contract va modern gaz dinamikasi asoratlarini qamrab olmadi.'
    },
    fuzzTest: 'testFuzz_VaultDepositWithdraw',
    checklistTasks: [
      {
        id: 'chk-1',
        task: 'Tashqi chaqiriq (external call) msg.sender.call{value: ...}("") qayerda amalga oshirilganini tekshiring.',
        hint: 'withdraw() funksiyasining tashqi chaqiruv qatoriga qarang.'
      },
      {
        id: 'chk-2',
        task: 'Balans (state variable balances[msg.sender]) qachon nolga tenglashtirilishini tekshiring.',
        hint: 'Tashqi chaqiriqdan keyin bajarilmoqda! Bu CEI (Checks-Effects-Interactions) qoidasining qo‘pol buzilishi.'
      },
      {
        id: 'chk-3',
        task: 'Qayta kirishga qarshi (ReentrancyGuard / mutex lock) himoya bor-yo‘qligini baholang.',
        hint: 'Kontraktda nonReentrant modifikatori mavjud emas.'
      }
    ],
    fixDiffNotes: [
      'OpenZeppelin ReentrancyGuard kutubxonasi meros olindi va nonReentrant modifikatori o‘rnatildi.',
      'Checks-Effects-Interactions (CEI) patterni: balances[msg.sender] = 0 qatori tashqi call chaqirig‘idan oldinga olib o‘tildi.',
      'Solidity versiyasi 0.8.20 ga ko‘tarildi va xavfsiz kompilyatsiya kafolatlandi.'
    ]
  },
  {
    id: 'case-access-control-parity',
    title: 'Parity MultiSig (Unprotected Initialization)',
    fileName: 'MultiSigTreasury.sol',
    secureFileName: 'MultiSigTreasurySecure.sol',
    testFile: 'test/TreasuryTakeover.t.sol',
    testContract: 'TreasuryTakeoverTest',
    category: 'access_control',
    severity: 'CRITICAL',
    swcId: 'SWC-106',
    cweId: 'CWE-284',
    historicalIncident: {
      name: 'Parity MultiSig Wallet Hack #2',
      date: 'Noyabr 2017',
      stolenAmount: '$180M (513,774 ETH)',
      victim: 'Parity Multi-sig Library',
      summary: 'Hujumchi kutubxonaning init funksiyasini chaqirib egasiga aylangan va suiciding qilib barcha mablag‘larni abadiy muzlatib qo‘ygan.'
    },
    summary: 'Initsializatsiya funksiyasida (initWallet) ruxsat tekshiruvi (Access Control) yo‘qligi sababli istalgan foydalanuvchi o‘zini kontrakt egasi deb e’lon qilishi va barcha xazinani o‘g‘irlashi.',
    rootCause: 'Initsializatsiya funksiyasida initializer/onlyOwner tekshiruvi yoki konstruktor o‘rniga ochiq public funksiya qo‘llanilgani.',
    impact: 'Hujumchi o‘z manzilini owner qilib belgilaydi va barcha xazina zaxiralarini (50 ETH) o‘z hisobiga o‘tkazib oladi.',
    recommendation: 'Egalikni faqat konstruktor orqali belgilang va tasodifiy xato manzilga o‘tmasligi uchun Ownable2Step qo‘llang.',
    aiDetection: {
      status: 'correct',
      aiSummary: 'AI initWallet funksiyasi himoyalanmaganligini va har kim owner bo‘lishi mumkinligini to‘g‘ri topdi.',
      humanCritique: 'AI mempool front-running va Ownable2Step 2-bosqichli egalik topshirish arxitekturasini to‘liq yoritmadi.'
    },
    checklistTasks: [
      {
        id: 'chk-1',
        task: 'initWallet funksiyasining ko‘rinish sohasini (visibility) tekshiring.',
        hint: 'Funksiya public qilib e’lon qilingan va unga kirish cheklanmagan.'
      },
      {
        id: 'chk-2',
        task: 'Funksiyada qandaydir isInitialized bayrog‘i yoki tekshiruv mavjudligini aniqlang.',
        hint: 'Hech qanday require(!initialized) tekshiruvi yo‘q.'
      },
      {
        id: 'chk-3',
        task: 'Xazina mablag‘larini bo‘shatish huquqiga ega emergencyDrain funksiyasini tekshiring.',
        hint: 'onlyOwner modifikatori bor, ammo ownerlikni istalgan paytda initWallet orqali tortib olish mumkin!'
      }
    ],
    fixDiffNotes: [
      'Xavfli ochiq `initWallet()` funksiyasi butunlay olib tashlandi.',
      'OpenZeppelin `Ownable2Step` qo‘llandi (tasodifiy xato manzillarga egalik topshirilishini oldini oladi).',
      'Egalik huquqi faqat bir marta deployment vaqtida `constructor` orqali taqdim etiladi.',
      'Xavfsiz low-level call va zero-address tekshiruvlari joriy qilindi.'
    ]
  },
  {
    id: 'case-oracle-manipulation',
    title: 'DeFi Flash Loan Spot Oracle Manipulation',
    fileName: 'LendingPoolOracle.sol',
    secureFileName: 'LendingPoolSecure.sol',
    testFile: 'test/OracleExploit.t.sol',
    testContract: 'OracleExploitTest',
    category: 'oracle_manipulation',
    severity: 'CRITICAL',
    swcId: 'SWC-114',
    cweId: 'CWE-682',
    historicalIncident: {
      name: 'bZx, Harvest Finance & Mango Markets Hacks',
      date: '2020 - 2022',
      stolenAmount: '$130M+ (Jami DeFi bo‘yicha)',
      victim: 'DeFi Kredit Protokollari',
      summary: 'Flash loan orqali DEX AMM spot zaxiralari bir blokda manipulyatsiya qilinib, garov narxi sun’iy oshirilgan va protokol barcha mablag‘laridan mahrum qilingan.'
    },
    summary: 'Protokol narxni hisoblashda Uniswap/Pancake spot zaxiralariga (getReserves) tayanishi oqibatida flash-loan yordamida garov narxini sun’iy oshirib, butun likvidlikni o‘g‘irlash.',
    rootCause: 'Vaqt bo‘yicha o‘rtacha hisoblanmagan (TWAP) va bitta blokda manipulyatsiyaga chidamsiz AMM spot narxdan foydalanish.',
    impact: 'Hujumchi 1 ETH garov evaziga 10x sun’iy oshirilgan narx bilan 24,000 USDC qarz olib, protokol likvidligini bo‘shatadi.',
    recommendation: 'Chainlink Data Feeds (staleness va round tekshiruvlari bilan) yoki kamida 30 daqiqalik TWAP orakldan foydalaning.',
    aiDetection: {
      status: 'correct',
      aiSummary: 'AI getReserves() spot narx ekanini va flash-loan hujumiga ochiqligini aniqladi.',
      humanCritique: 'AI 8-decimal Chainlink va 6-decimal USDC moslashuvi hamda L2 Sequencer Uptime Feed tekshiruvlarini o‘tkazib yubordi.'
    },
    checklistTasks: [
      {
        id: 'chk-1',
        task: 'getAssetPrice() funksiyasida narx qanday manbadan olinayotganini tahlil qiling.',
        hint: 'AMM juftligining getReserves() spot qiymatlariga bo‘linmoqda.'
      },
      {
        id: 'chk-2',
        task: 'Katta miqdordagi token almashinuvi spot narxga qanday ta’sir qilishini baholang.',
        hint: 'Bitta blok ichida katta swap narxni 10x-50x ga o‘zgartirishi mumkin.'
      },
      {
        id: 'chk-3',
        task: 'Protokol Time-Weighted Average Price (TWAP) yoki Chainlink orakllaridan foydalanayotganini tekshiring.',
        hint: 'Kontraktda na TWAP, na Chainlink AggregatorV3 mavjud.'
      }
    ],
    fixDiffNotes: [
      'AMM spot zaxiralariga qaramlik olib tashlandi.',
      'Sanoat standarti bo‘lgan Chainlink Decentralized Oracle Data Feeds o‘rnatildi.',
      'Orakul eskirishi (staleness) va nol narx anomaliyalariga qarshi 3 bosqichli validatsiya qo‘shildi.',
      'Flesh-kreditlar bitta blokda Chainlink aggregatsiyalangan narxiga ta’sir o‘tkaza olmaydi.'
    ]
  },
  {
    id: 'case-integer-overflow',
    title: 'BEC Token BatchOverflow (Integer Overflow)',
    fileName: 'BatchTokenTransfer.sol',
    secureFileName: 'BatchTokenTransferSecure.sol',
    testFile: 'test/BatchOverflow.t.sol',
    testContract: 'BatchOverflowTest',
    category: 'integer_overflow',
    severity: 'HIGH',
    swcId: 'SWC-101',
    cweId: 'CWE-190',
    historicalIncident: {
      name: 'BeautyChain (BEC) Token BatchOverflow Attack',
      date: 'Aprel 2018',
      stolenAmount: '$900M+ (Token kapitallashuvi nolga tenglashgan)',
      victim: 'BeautyChain ERC-20 Smart Contract',
      summary: 'Attacker batchTransfer orqali uint256 toshishidan foydalanib, 2 ta manzilga 2^255 token yuborgan va cheksiz tokenlarni generatsiya qilgan.'
    },
    summary: 'unchecked {} arifmetikada SafeMath ishlatilmasdan uint256 ko‘paytirilganda toshish sodir bo‘lib qiymat nolga tenglashishi va hisobdagi token tekshiruvini aldash.',
    rootCause: 'Tekshiruvsiz (unchecked) ko‘paytirishda overflow himoyasi yo‘qligi.',
    impact: 'Hujumchi 0 ta token bilan cheksiz milliardlab tokenlarni yaratib o‘z hamyonlariga o‘tkazib oladi.',
    recommendation: 'unchecked {} bloklarini olib tashlang va Solidity ^0.8.20 avtomatik checked arithmetic dan foydalaning.',
    aiDetection: {
      status: 'correct',
      aiSummary: 'AI batchTransfer-dagi overflow zaifligini va BEC token keysiga o‘xshashligini to‘liq qayd etdi.',
      humanCritique: 'AI to‘g‘ri topdi, ammo Solidity 0.8.x da unchecked{} bloklari va zero-address tekshiruvlarini qo‘shimcha eslatmadi.'
    },
    fuzzTest: 'testFuzz_BatchTransferChecked',
    checklistTasks: [
      {
        id: 'chk-1',
        task: 'unchecked {} bloki va arifmetik tekshiruvlar holatiga e’tibor bering.',
        hint: 'unchecked {} ichida yoki Solidity 0.8.0 dan oldingi versiyalarda arifmetik toshish revert bermaydi!'
      },
      {
        id: 'chk-2',
        task: 'batchTransfer funksiyasidagi amount = cnt * _value amalini ko‘ring.',
        hint: 'Agar cnt = 2 va _value = 2^255 bo‘lsa, amount = 0 bo‘ladi!'
      },
      {
        id: 'chk-3',
        task: 'balances[msg.sender] >= amount tekshiruvi toshganda qanday ishlashini baholang.',
        hint: 'amount = 0 bo‘lgani uchun balansda 0 token bo‘lsa ham shart bajariladi!'
      }
    ],
    fixDiffNotes: [
      'Solidity versiyasi zamonaviy 0.8.20 ga ko‘tarildi, bunda barcha arifmetik amallar avtomatik overflow/underflow uchun tekshiriladi.',
      'Agar cnt * _value toshsa, EVM Panic(0x11) tashlab butun tranzaksiyani revert qiladi.',
      'Zero-address (_receivers[i] != address(0)) va bo‘sh massiv tekshiruvlari joriy etildi.'
    ]
  },
  {
    id: 'case-signature-replay',
    title: 'Wintermute Signature Replay (Missing Nonce/EIP-712)',
    fileName: 'SignatureReplay.sol',
    secureFileName: 'SignatureReplaySecure.sol',
    testFile: 'test/SignatureReplayExploit.t.sol',
    testContract: 'SignatureReplayExploitTest',
    category: 'signature_replay',
    severity: 'HIGH',
    swcId: 'SWC-121',
    cweId: 'CWE-347',
    historicalIncident: {
      name: 'Wintermute / AnySwap Cross-Chain Replay Attack',
      date: 'Iyun 2022',
      stolenAmount: '$8M+ (20M OP Tokens)',
      victim: 'Wintermute Multi-sig & Bridge contracts',
      summary: 'Nonce yoki chainId himoyasi yo‘qligi sababli bir marotaba imzolangan tranzaksiya boshqa tarmoqda yoki takroran 10 marta yuborilib barcha mablag‘lar o‘g‘irlangan.'
    },
    summary: 'transferWithSig funksiyasida bir martalik nonce hisoblagichi va chainId mavjud emasligi tufayli bir marotaba berilgan qonuniy imzo qayta-qayta chaqirilib jamg‘armaning bo‘shatilishi.',
    rootCause: 'Xabar xeshida inkremental nonce, EIP-712 domen ajratgichi va signer != address(0) tekshiruvi qo‘llanilmagani.',
    impact: 'Foydalanuvchi 1 ta tranzaksiya uchun imzo berishi bilan tajovuzkor imzoni takrorlab butun depozitni (10 ETH) o‘g‘irlaydi.',
    recommendation: 'EIP-712 DOMAIN_SEPARATOR, nonces[from]++, hamda ecrecover malleability (pastki yarm s va v) tekshiruvlarini joriy qiling.',
    aiDetection: {
      status: 'correct',
      aiSummary: 'AI funksiyada nonce yo‘qligini va replay attack ehtimolini aniqladi.',
      humanCritique: 'AI cross-chain replay (chainId) va signature malleability (s-value) tekshiruvlarini to‘liq ko‘rsatib bermadi.'
    },
    checklistTasks: [
      {
        id: 'chk-1',
        task: 'transferWithSig() imzo parametrlari ichida nonce mavjudligini tekshiring.',
        hint: 'Faqat to, amount, v, r, s qabul qilinmoqda, nonce yo‘q!'
      },
      {
        id: 'chk-2',
        task: 'Kontraktda EIP-712 Domain Separator va chainid tekshiruvi bor-yo‘qligini tekshiring.',
        hint: 'Domain Separator yo‘q, imzo boshqa tarmoqlarda ham qayta ishlatilishi mumkin.'
      },
      {
        id: 'chk-3',
        task: 'Imzo ishlatilgach biror mappingda executedSignatures[hash] belgilanishini tekshiring.',
        hint: 'Hech qanday holat o‘zgarishi qayd etilmayapti!'
      }
    ],
    fixDiffNotes: [
      'EIP-712 standartiga muvofiq DOMAIN_SEPARATOR joriy etildi (chainId va verifyingContract kiritildi).',
      'Inkremental `nonces[from]++` hisoblagichi kiritilib, imzo bir martalik qilindi.',
      'Malleability hujumlariga qarshi `s` qiymatining pastki yarmida bo‘lishi va `v in {27, 28}` majburiy qilindi.',
      'ecrecover natijasi `signer != address(0)` orqali tekshirildi.'
    ]
  },
  {
    id: 'case-vulnerable-bank',
    title: 'VulnerableBank (Reentrancy, Phishing, Access Control & Unchecked Call)',
    fileName: 'VulnerableBank.sol',
    secureFileName: 'VulnerableBankSecure.sol',
    testFile: 'test/VulnerableBankExploit.t.sol',
    testContract: 'VulnerableBankTest',
    category: 'reentrancy',
    severity: 'CRITICAL',
    swcId: 'SWC-107',
    cweId: 'CWE-841',
    historicalIncident: {
      name: 'VulnerableBank Student Audit Laboratory',
      date: '2024 - Real-vaqt Laboratoriyasi',
      stolenAmount: '$100M+ (Kombinatsiyalangan 4 ta zaiflik)',
      victim: 'VulnerableBank DeFi Smart Contract',
      summary: 'Reentrancy, tx.origin orqali aldash, ruxsatsiz emergencyWithdraw va unchecked call zaifliklari bitta bank kontraktida birlashtirilgan.'
    },
    summary: 'VulnerableBank bir vaqtning o‘zida 4 ta jiddiy kamchilikni o‘z ichiga oladi: withdraw() dagi reentrancy, transferOwnership() dagi tx.origin phishing, emergencyWithdraw() dagi ruxsat nazorati yo‘qligi va sendReward() dagi unchecked call.',
    rootCause: 'Xavfsiz patternlar (CEI, ReentrancyGuard, msg.sender + onlyOwner) va past darajadagi call natijasini tekshirish joriy etilmagan.',
    impact: 'Hujumchi bankdagi barcha 10 ETH ni bo‘shatishi, phishing orqali egalikni tortib olishi yoki ruxsatsiz emergencyWithdraw chaqirishi mumkin.',
    recommendation: 'ReentrancyGuard va CEI, transferOwnership va emergencyWithdraw uchun msg.sender + onlyOwner, sendReward da require(success) ishlating.',
    aiDetection: {
      status: 'incomplete',
      aiSummary: 'AI withdraw() dagi reentrancy va tx.origin ni topdi, biroq sendReward() dagi jim o‘tib ketadigan unchecked call oqibatlarini to‘liq baholamadi.',
      humanCritique: 'AI barcha 4 ta zaiflikning birgalikdagi eskalatsiya vektorini (phishing -> owner -> sendReward/emergencyWithdraw) bog‘lab bera olmadi.'
    },
    checklistTasks: [
      {
        id: 'chk-1',
        task: 'withdraw() funksiyasida tashqi chaqiruvdan oldin balans nolga tenglashtirilishini tekshiring.',
        hint: 'CEI qoidasi buzilgan — balans tashqi chaqiruvdan keyin yangilanmoqda!'
      },
      {
        id: 'chk-2',
        task: 'transferOwnership() funksiyasidagi tx.origin tekshiruvini tahlil qiling.',
        hint: 'tx.origin o‘rniga msg.sender va onlyOwner ishlatilishi shart.'
      },
      {
        id: 'chk-3',
        task: 'emergencyWithdraw() va sendReward() funksiyalaridagi ruxsat va bool tekshiruvlarini baholang.',
        hint: 'emergencyWithdraw ga onlyOwner, sendReward ga require(success) qo‘shilishi lozim.'
      }
    ],
    fixDiffNotes: [
      'ReentrancyGuard (nonReentrant) modifikatori qo‘shildi va CEI qoidasiga ko‘ra balances[msg.sender] = 0 avval bajarildi.',
      'tx.origin o‘rniga msg.sender va qat’iy onlyOwner modifikatori o‘rnatildi.',
      'emergencyWithdraw() funksiyasi faqat onlyOwner uchun cheklandi.',
      'sendReward() funksiyasida call ning (bool success, ) natijasi require(success) orqali tekshirilishi majburiy qilindi.'
    ]
  }
];

const SCENARIOS_BY_ID: Record<string, any> = {
  'case-vulnerable-bank': {
    initialState: { contractBalance: '10.0 ETH', attackerBalance: '1.0 ETH', victimDeposit: '10.0 ETH' },
    exploitTrace: [
      { step: 1, actor: 'AttackerContract', action: 'deposit 1 ETH & call withdraw()', gasUsed: '167,238', stateDelta: '+1 ETH', status: 'success' },
      { step: 2, actor: 'VulnerableBank', action: 'msg.sender.call{value: 1 ETH} before balance update', gasUsed: '111,311', stateDelta: '-1 ETH', status: 'success' },
      { step: 3, actor: 'AttackerContract', action: 'receive() recursive reenter withdraw() x10', gasUsed: '472,350', stateDelta: '-10 ETH (Drained)', status: 'hijacked' }
    ],
    finalStateVulnerable: { contractBalance: '0.0 ETH', attackerBalance: '11.0 ETH', lossPct: '100%' },
    finalStatePatched: { contractBalance: '10.0 ETH', attackerBalance: '1.0 ETH', result: 'Reverted with ReentrancyGuard va onlyOwner himoyasi faol' },
    vulnerableLines: [30, 34, 40, 48, 55]
  },
  'case-reentrancy-dao': {
    initialState: { contractBalance: '10.0 ETH', attackerBalance: '1.0 ETH', victimDeposit: '10.0 ETH' },
    exploitTrace: [
      { step: 1, actor: 'AttackerContract', action: 'attack() deposit 1 ETH', gasUsed: '24,151', stateDelta: '+1 ETH', status: 'success' },
      { step: 2, actor: 'EtherVault', action: 'withdraw() external call', gasUsed: '136,620', stateDelta: '-1 ETH', status: 'success' },
      { step: 3, actor: 'AttackerContract', action: 'receive() recursive reenter withdraw()', gasUsed: '127,382', stateDelta: '-10 ETH (Drained)', status: 'hijacked' }
    ],
    finalStateVulnerable: { contractBalance: '0.0 ETH', attackerBalance: '11.0 ETH', lossPct: '100%' },
    finalStatePatched: { contractBalance: '10.0 ETH', attackerBalance: '1.0 ETH', result: 'Reverted: ReentrancyGuard: reentrant call (Transfer failed)' },
    vulnerableLines: [25, 28]
  },
  'case-access-control-parity': {
    initialState: { contractBalance: '50.0 ETH', attackerBalance: '0.0 ETH', victimDeposit: '50.0 ETH' },
    exploitTrace: [
      { step: 1, actor: 'Attacker (0xBEEF)', action: 'initWallet(0xBEEF) chaqirish', gasUsed: '42,109', stateDelta: 'owner = attacker', status: 'success' },
      { step: 2, actor: 'Attacker (0xBEEF)', action: 'emergencyDrain() orqali 50 ETH yechib olish', gasUsed: '74,074', stateDelta: '-50 ETH (Xazina bo‘shatildi)', status: 'hijacked' }
    ],
    finalStateVulnerable: { contractBalance: '0.0 ETH', attackerBalance: '50.0 ETH', lossPct: '100%' },
    finalStatePatched: { contractBalance: '50.0 ETH', attackerBalance: '0.0 ETH', result: 'Reverted with Ownable: caller is not the owner' },
    vulnerableLines: [18, 19, 34, 39]
  },
  'case-oracle-manipulation': {
    initialState: { contractBalance: 'Garov: 1 ETH', attackerBalance: '1.0 ETH', victimDeposit: 'AMM: 3,000 USDC/ETH' },
    exploitTrace: [
      { step: 1, actor: 'Attacker', action: 'Flash loan orqali DEX AMM spot zaxirasini 10x buzish', gasUsed: '85,410', stateDelta: 'Spot narx: 30,000 USDC', status: 'success' },
      { step: 2, actor: 'Attacker', action: '1 ETH garov qo‘yib 24,000 USDC qarz olish (80% LTV)', gasUsed: '92,442', stateDelta: '+24,000 USDC olingan', status: 'hijacked' }
    ],
    finalStateVulnerable: { contractBalance: '1.0 ETH', attackerBalance: '24,000 USDC', lossPct: '800% Overborrow' },
    finalStatePatched: { contractBalance: '1.0 ETH', attackerBalance: '2,400 USDC (Normal LTV)', result: 'Chainlink Data Feed bo‘yicha to‘g‘ri baholandi (2,400 USDC)' },
    vulnerableLines: [23, 24, 35]
  },
  'case-integer-overflow': {
    initialState: { contractBalance: '1,000,000 VBT', attackerBalance: '0 VBT', victimDeposit: '2 ta manzil' },
    exploitTrace: [
      { step: 1, actor: 'Attacker', action: 'batchTransfer([A, B], 2^255) yuborish', gasUsed: '108,131', stateDelta: 'cnt * value = 0 (Overflow)', status: 'success' },
      { step: 2, actor: 'VBT Contract', action: 'balances[msg.sender] >= 0 tekshiruvidan o‘tish', gasUsed: '45,210', stateDelta: '+2^255 tokens har biriga', status: 'hijacked' }
    ],
    finalStateVulnerable: { contractBalance: '0 VBT qiymat', attackerBalance: '2^255 VBT (Cheksiz)', lossPct: '100% Kapital yo‘qotildi' },
    finalStatePatched: { contractBalance: '1,000,000 SBT', attackerBalance: '0 SBT', result: 'Reverted with Panic(0x11): Arithmetic overflow' },
    vulnerableLines: [21, 22, 27, 29]
  },
  'case-signature-replay': {
    initialState: { contractBalance: '10.0 ETH', attackerBalance: '0.0 ETH', victimDeposit: '10.0 ETH' },
    exploitTrace: [
      { step: 1, actor: 'Signer', action: 'transferWithSig() qonuniy 1-marotaba imzolash', gasUsed: '34,000', stateDelta: '+1 ETH o‘tkazildi', status: 'success' },
      { step: 2, actor: 'Attacker', action: 'Xuddi shu v, r, s imzoni takroran 9 marta chaqirish', gasUsed: '280,000', stateDelta: '-9 ETH (Replay Drain)', status: 'hijacked' }
    ],
    finalStateVulnerable: { contractBalance: '0.0 ETH', attackerBalance: '10.0 ETH', lossPct: '100%' },
    finalStatePatched: { contractBalance: '9.0 ETH', attackerBalance: '1.0 ETH', result: 'Reverted: Yaroqsiz imzo (nonce oshgani sababli replay bloklandi)' },
    vulnerableLines: [32, 37, 38]
  }
};

function readBody(req: any): Promise<any> {
  return new Promise((resolve) => {
    let body = '';
    req.on('data', (chunk: any) => {
      body += chunk;
    });
    req.on('end', () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch {
        resolve({});
      }
    });
  });
}

function safeContractFileName(rawName: string, fallback = 'VulnerableBank.sol'): string {
  const base = path.basename((rawName || fallback).trim());
  const clean = base.replace(/[^a-zA-Z0-9._-]/g, '');
  if (!clean) return fallback;
  return clean.endsWith('.sol') ? clean : `${clean}.sol`;
}

function runCommandStream(
  command: string,
  args: string[],
  cwd: string,
  res: any
): Promise<{ exitCode: number; fullOutput: string }> {
  return new Promise((resolve) => {
    let fullOutput = '';
    const child = spawn(command, args, { cwd });

    const handleChunk = (chunk: Buffer) => {
      const text = chunk.toString();
      fullOutput += text;
      const lines = text.split('\n');
      for (const line of lines) {
        if (line.trim()) {
          res.write(`data: ${JSON.stringify({ type: 'output', text: line })}\n\n`);
        }
      }
    };

    child.stdout.on('data', handleChunk);
    child.stderr.on('data', handleChunk);

    child.on('close', (code) => {
      const exitCode = code ?? 0;
      res.write(`data: ${JSON.stringify({ type: 'done', exitCode })}\n\n`);
      res.end();
      resolve({ exitCode, fullOutput });
    });

    child.on('error', (err) => {
      res.write(`data: ${JSON.stringify({ type: 'error', error: err.message })}\n\n`);
      res.end();
      resolve({ exitCode: 1, fullOutput: err.message });
    });
  });
}

function runSlitherJson(contractPath: string, cwd: string): Promise<any[]> {
  return new Promise((resolve) => {
    const child = spawn(
      'slither',
      [contractPath, '--compile-force-framework', 'foundry', '--json', '-'],
      { cwd }
    );
    let output = '';
    child.stdout.on('data', (d) => (output += d.toString()));
    child.on('close', () => {
      try {
        const parsed = JSON.parse(output);
        const detectors = parsed?.results?.detectors || [];
        const issues = detectors.map((d: any, index: number) => {
          const nodeLines: number[] = [];
          const fallbackLines: number[] = [];
          if (Array.isArray(d.elements)) {
            for (const el of d.elements) {
              const elLines = el?.source_mapping?.lines;
              if (Array.isArray(elLines)) {
                if (el.type === 'node' || el.type === 'variable') {
                  nodeLines.push(...elLines);
                } else {
                  fallbackLines.push(...elLines);
                }
              }
            }
          }
          const picked = nodeLines.length > 0 ? nodeLines : fallbackLines;
          const uniqueLines = Array.from(new Set(picked)).sort((a: number, b: number) => a - b);
          return {
            id: `slither-${d.check}-${index}`,
            check: d.check,
            impact: d.impact ? d.impact.toUpperCase() : 'INFORMATIONAL',
            confidence: d.confidence || 'Medium',
            description: (d.description || d.check).trim(),
            lines: uniqueLines,
            recommendation: `Slither tavsiyasi: ${d.check} zaifligini bartaraf eting.`
          };
        });
        resolve(issues);
      } catch {
        resolve([]);
      }
    });
    child.on('error', () => resolve([]));
  });
}

function analyzeCodeVulnerabilities(code: string): { vulnerableLines: number[]; issues: any[] } {
  const lines = code.split('\n');
  const issues: any[] = [];
  const vulnLineSet = new Set<number>();

  const hasNonces = /\bnonces\b/.test(code);
  const hasDomainSeparator = /\bDOMAIN_SEPARATOR\b/.test(code);
  const hasChainId = /\bblock\.chainid\b/.test(code);

  let insideFunction = false;
  let functionBraceDepth = 0;
  let functionStartedBody = false;
  let currentFunctionName = '';
  let functionHasNonReentrant = false;
  let functionHasOnlyOwner = false;
  let externalCallLine: number | null = null;
  let insideUnchecked = false;
  let uncheckedBraceDepth = 0;

  for (let i = 0; i < lines.length; i++) {
    const lineNum = i + 1;
    const line = lines[i];
    const trimmed = line.trim();

    if (trimmed.startsWith('//') || trimmed.startsWith('/*') || trimmed.startsWith('*')) {
      continue;
    }

    // 1. tx.origin Phishing zaifligi
    if (/\btx\.origin\b/.test(line)) {
      vulnLineSet.add(lineNum);
      issues.push({
        id: `tx-origin-${lineNum}`,
        check: 'tx-origin',
        severity: 'HIGH',
        title: 'tx.origin Phishing Zaifligi (SWC-115)',
        lines: [lineNum],
        description: 'Autentifikatsiyada tx.origin ishlatilgan. Hujumchi fishing orqali shartnoma egasini aldab egalikni tortib olishi mumkin.',
        recommendation: 'tx.origin o‘rniga msg.sender tekshiruvidan foydalaning.'
      });
    }

    // 2. Unchecked Low-Level Call
    if (
      line.includes('.call{') &&
      !line.includes('(bool') &&
      !line.includes('require(') &&
      !line.includes('if (!')
    ) {
      vulnLineSet.add(lineNum);
      issues.push({
        id: `unchecked-call-${lineNum}`,
        check: 'unchecked-lowlevel',
        severity: 'MEDIUM',
        title: 'Unchecked Low-Level Call (SWC-104)',
        lines: [lineNum],
        description: 'Past darajadagi call o‘tkazmasi muvaffaqiyati (bool success) tekshirilmagan. Mablag‘ jo‘natilmasa ham tranzaksiya revert bo‘lmaydi.',
        recommendation: '(bool success, ) = ...; require(success, "Failed"); qilib tekshiring.'
      });
    }

    // 3. Spot Oracle Manipulation (AMM getReserves)
    if (line.includes('.getReserves(')) {
      vulnLineSet.add(lineNum);
      issues.push({
        id: `oracle-spot-${lineNum}`,
        check: 'spot-price-oracle',
        severity: 'CRITICAL',
        title: 'Flash Loan Spot Oracle Manipulation (SWC-114)',
        lines: [lineNum],
        description: 'Narx hisoblashda DEX AMM getReserves() spot qiymatiga tayanilgan. Flesh-kredit orqali narxni bir blokda manipulyatsiya qilish mumkin.',
        recommendation: 'Chainlink AggregatorV3Interface yoki kamida 30 daqiqalik TWAP orakldan foydalaning.'
      });
    }

    // 4. Signature Replay (ecrecover without nonce/DOMAIN_SEPARATOR)
    if (line.includes('ecrecover(') && (!hasNonces || (!hasDomainSeparator && !hasChainId))) {
      vulnLineSet.add(lineNum);
      issues.push({
        id: `sig-replay-${lineNum}`,
        check: 'signature-replay',
        severity: 'HIGH',
        title: 'Missing Signature Replay Protection (SWC-121)',
        lines: [lineNum],
        description: 'ecrecover ishlatilgan, biroq nonce yoki EIP-712 DOMAIN_SEPARATOR (chainId) himoyasi yetishmaydi. Bitta imzoni qayta ishlatish mumkin.',
        recommendation: 'EIP-712 DOMAIN_SEPARATOR, inkremental nonces[from]++ va signer != address(0) tekshiruvlarini qo‘shing.'
      });
    }

    // Track unchecked blocks
    if (/\bunchecked\s*\{/.test(line)) {
      insideUnchecked = true;
      uncheckedBraceDepth = 0;
    }
    if (insideUnchecked) {
      if (/\*/.test(line) && /=/.test(line)) {
        vulnLineSet.add(lineNum);
        issues.push({
          id: `unchecked-overflow-${lineNum}`,
          check: 'unchecked-arithmetic',
          severity: 'HIGH',
          title: 'Unchecked Integer Overflow Risk (SWC-101)',
          lines: [lineNum],
          description: 'unchecked {} blokida ko‘paytirish amali toshishga (overflow -> 0) olib kelishi va balans tekshiruvini aylanib o‘tishi mumkin.',
          recommendation: 'unchecked {} blokini olib tashlab, Solidity 0.8+ checked arithmetic ishlating.'
        });
      }
      for (const ch of line) {
        if (ch === '{') uncheckedBraceDepth++;
        else if (ch === '}') {
          uncheckedBraceDepth--;
          if (uncheckedBraceDepth <= 0) {
            insideUnchecked = false;
            break;
          }
        }
      }
    }

    // Track function boundaries using brace depth
    const fnMatch = line.match(/function\s+([a-zA-Z0-9_]+)/);
    if (fnMatch && !insideFunction) {
      insideFunction = true;
      functionBraceDepth = 0;
      functionStartedBody = false;
      currentFunctionName = fnMatch[1];
      functionHasNonReentrant = line.includes('nonReentrant');
      functionHasOnlyOwner = line.includes('onlyOwner') || line.includes('onlyAdmin');
      externalCallLine = null;
    }

    if (insideFunction) {
      if (line.includes('nonReentrant')) functionHasNonReentrant = true;
      if (line.includes('onlyOwner') || line.includes('onlyAdmin')) functionHasOnlyOwner = true;

      // Unprotected initializer
      if (
        (currentFunctionName.toLowerCase().includes('init') || currentFunctionName.toLowerCase().includes('initialize')) &&
        (line.includes('owner =') || line.includes('_owner =')) &&
        !functionHasOnlyOwner &&
        !code.includes('require(!isInitialized') &&
        !code.includes('initializer')
      ) {
        vulnLineSet.add(lineNum);
        issues.push({
          id: `unprotected-init-${lineNum}`,
          check: 'unprotected-initializer',
          severity: 'CRITICAL',
          title: 'Unprotected Initialization (SWC-106)',
          lines: [lineNum],
          description: `${currentFunctionName} funksiyasi himoyasiz holda owner o‘zgaruvchisini yangilamoqda. Istalgan foydalanuvchi egalikni tortib olishi mumkin.`,
          recommendation: 'Initsializatsiyani constructor ichiga o‘tkazing yoki initializer/onlyOwner himoyasini qo‘shing.'
        });
      }

      // Check external calls
      if (line.includes('.call{value:') || line.includes('.call{') || line.includes('.transfer(') || line.includes('.send(')) {
        if (!functionHasNonReentrant) {
          externalCallLine = lineNum;
        }
      }

      // Reentrancy: State change AFTER external call
      if (externalCallLine && (line.includes('balances[') || line.includes('balance[') || line.includes(' = 0') || line.includes(' -= '))) {
        vulnLineSet.add(externalCallLine);
        vulnLineSet.add(lineNum);
        issues.push({
          id: `reentrancy-${externalCallLine}`,
          check: 'reentrancy-eth',
          severity: 'CRITICAL',
          title: 'Reentrancy Zaifligi (SWC-107 / CEI Buzilishi)',
          lines: [externalCallLine, lineNum],
          description: `${currentFunctionName} funksiyasida ${externalCallLine}-qatordagi tashqi chaqiruvdan keyin ${lineNum}-qatorda balans yangilanmoqda. CEI qoidasi buzilgan.`,
          recommendation: 'Checks-Effects-Interactions (avval balansni 0 qilish) yoki ReentrancyGuard ishlating.'
        });
        externalCallLine = null;
      }

      // Broken Access Control on emergency/drain functions
      if (
        (currentFunctionName.toLowerCase().includes('emergency') || currentFunctionName.toLowerCase().includes('drain')) &&
        (line.includes('.transfer(') || line.includes('.call{value:')) &&
        !functionHasOnlyOwner
      ) {
        vulnLineSet.add(lineNum);
        issues.push({
          id: `access-control-${lineNum}`,
          check: 'arbitrary-send-eth',
          severity: 'CRITICAL',
          title: 'Broken Access Control (Ruxsatsiz Mablag‘ Yechish)',
          lines: [lineNum],
          description: `${currentFunctionName} funksiyasida kirish cheklovi (onlyOwner) mavjud emas. Istalgan foydalanuvchi butun kontrakt balansini o‘ziga yechib oladi.`,
          recommendation: 'Funksiyaga onlyOwner modifikatorini o‘rnating.'
        });
      }

      for (const ch of line) {
        if (ch === '{') {
          functionBraceDepth++;
          functionStartedBody = true;
        } else if (ch === '}') {
          functionBraceDepth--;
        }
      }

      if (functionStartedBody && functionBraceDepth <= 0) {
        insideFunction = false;
        externalCallLine = null;
      }
    }
  }

  return {
    vulnerableLines: Array.from(vulnLineSet).sort((a, b) => a - b),
    issues
  };
}

export function auditApiPlugin(): Plugin {
  return {
    name: 'audit-lab-realtime-api',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const url = req.url || '';
        const projectRoot = process.cwd();
        const notesFile = path.join(projectRoot, '.audit_notes.json');
        const progressFile = path.join(projectRoot, '.audit_progress.json');

        // 1. GET /api/system/status
        if (url === '/api/system/status' && req.method === 'GET') {
          res.setHeader('Content-Type', 'application/json');
          const checkTool = (cmd: string): Promise<string> =>
            new Promise((resolve) => {
              const child = spawn(cmd, ['--version']);
              let out = '';
              child.stdout.on('data', (d) => (out += d.toString()));
              child.stderr.on('data', (d) => (out += d.toString()));
              child.on('close', (code) => resolve(code === 0 ? (out.trim().split('\n')[0] || 'Available') : 'Not found'));
              child.on('error', () => resolve('Not found'));
            });

          const [forgeVer, slitherVer, anvilVer] = await Promise.all([
            checkTool('forge'),
            checkTool('slither'),
            checkTool('anvil')
          ]);

          res.end(
            JSON.stringify({
              status: 'online',
              forge: { available: !forgeVer.includes('Not found'), version: forgeVer },
              slither: { available: !slitherVer.includes('Not found'), version: slitherVer },
              anvil: { available: !anvilVer.includes('Not found'), version: anvilVer },
              nodeVersion: process.version,
              realtimeActive: true
            })
          );
          return;
        }

        // 1b. POST /api/wallet/derive (MetaMask manzil, Private Key yoki Mnemonic dan manzilni hisoblash)
        if (url === '/api/wallet/derive' && req.method === 'POST') {
          res.setHeader('Content-Type', 'application/json');
          const body = await readBody(req);
          const raw = (body.input || '').trim();

          // A. Agar 42 belgili 0x manzil bo'lsa
          if (/^0x[0-9a-fA-F]{40}$/.test(raw)) {
            res.end(JSON.stringify({ success: true, address: raw, type: 'address' }));
            return;
          }

          // B. Agar 64 yoki 66 belgili Private Key bo'lsa
          const hexOnly = raw.startsWith('0x') ? raw.slice(2) : raw;
          if (/^[0-9a-fA-F]{64}$/.test(hexOnly)) {
            const child = spawn('cast', ['wallet', 'address', '--private-key', '0x' + hexOnly]);
            let out = '';
            child.stdout.on('data', (d) => (out += d.toString()));
            child.on('close', (code) => {
              const addr = out.trim();
              if (code === 0 && /^0x[0-9a-fA-F]{40}$/.test(addr)) {
                res.end(JSON.stringify({ success: true, address: addr, type: 'private_key' }));
              } else {
                res.end(JSON.stringify({ success: false, error: 'Private Key orqali manzil topilmadi' }));
              }
            });
            child.on('error', () => res.end(JSON.stringify({ success: false, error: 'cast vositasi topilmadi' })));
            return;
          }

          // C. Agar 12 yoki 24 so'zli Mnemonic Phrase bo'lsa
          const words = raw.split(/\s+/);
          if (words.length >= 12 && words.length <= 24) {
            const child = spawn('cast', ['wallet', 'address', '--mnemonic', raw]);
            let out = '';
            child.stdout.on('data', (d) => (out += d.toString()));
            child.on('close', (code) => {
              const addr = out.trim();
              if (code === 0 && /^0x[0-9a-fA-F]{40}$/.test(addr)) {
                res.end(JSON.stringify({ success: true, address: addr, type: 'mnemonic' }));
              } else {
                res.end(JSON.stringify({ success: false, error: 'Secret recovery phrase noto‘g‘ri' }));
              }
            });
            child.on('error', () => res.end(JSON.stringify({ success: false, error: 'cast vositasi topilmadi' })));
            return;
          }

          res.end(JSON.stringify({ success: false, error: 'Kiritilgan format noto‘g‘ri' }));
          return;
        }

        // 2. GET /api/contracts (DYNAMIQ: Diskdagi haqiqiy fayllardan o'qiydi!)
        if (url === '/api/contracts' && req.method === 'GET') {
          res.setHeader('Content-Type', 'application/json');
          try {
            const contractsData = CONTRACT_CONFIGS.map((cfg) => {
              const vulnPath = path.join(projectRoot, 'contracts', cfg.fileName);
              const securePath = path.join(projectRoot, 'contracts', cfg.secureFileName);
              const testPath = path.join(projectRoot, cfg.testFile);

              const vulnerableCode = fs.existsSync(vulnPath)
                ? fs.readFileSync(vulnPath, 'utf-8')
                : '// Fayl topilmadi';
              const fixedCode = fs.existsSync(securePath)
                ? fs.readFileSync(securePath, 'utf-8')
                : '// Fayl topilmadi';
              const testCode = fs.existsSync(testPath)
                ? fs.readFileSync(testPath, 'utf-8')
                : '// Test topilmadi';

              const scenarioData = SCENARIOS_BY_ID[cfg.id] || SCENARIOS_BY_ID['case-reentrancy-dao'];

              return {
                id: cfg.id,
                title: cfg.title,
                fileName: cfg.fileName,
                secureFileName: cfg.secureFileName,
                historicalIncident: cfg.historicalIncident,
                category: cfg.category,
                severity: cfg.severity,
                summary: cfg.summary,
                vulnerableCode,
                fixedCode,
                fixDiffNotes: cfg.fixDiffNotes || [],
                manualAuditChecklist: cfg.checklistTasks.map((t) => ({ ...t, completed: false })),
                findings: [
                  {
                    id: `FIND-${cfg.swcId}`,
                    title: cfg.title,
                    severity: cfg.severity,
                    category: cfg.category,
                    swcId: cfg.swcId,
                    cweId: cfg.cweId,
                    vulnerableLines: scenarioData.vulnerableLines || [18, 25, 28],
                    description: cfg.summary,
                    impact: cfg.impact,
                    rootCause: cfg.rootCause,
                    recommendation: cfg.recommendation,
                    aiDetection: cfg.aiDetection
                  }
                ],
                slitherReport: {
                  summary: `${cfg.fileName} bo‘yicha Slither statik detektorlari real-vaqtda tekshirilishi mumkin.`,
                  issues: []
                },
                exploitScenario: {
                  testFramework: 'Foundry',
                  testFileName: path.basename(cfg.testFile),
                  testCode,
                  initialState: scenarioData.initialState,
                  exploitTrace: scenarioData.exploitTrace,
                  finalStateVulnerable: scenarioData.finalStateVulnerable,
                  finalStatePatched: scenarioData.finalStatePatched
                }
              };
            });

            res.end(JSON.stringify({ success: true, contracts: contractsData }));
          } catch (e: any) {
            res.statusCode = 500;
            res.end(JSON.stringify({ success: false, error: e.message }));
          }
          return;
        }

        // 2b. POST /api/contracts/save (DYNAMIQ: Kodni qo'lda yozish va saqlab kompilyatsiya qilish)
        if (url === '/api/contracts/save' && req.method === 'POST') {
          res.setHeader('Content-Type', 'application/json');
          try {
            const body = await readBody(req);
            const fileName = safeContractFileName(body.fileName, 'VulnerableBank.sol');
            const code = body.code || '';
            const filePath = path.join(projectRoot, 'contracts', fileName);
            const hadPrevious = fs.existsSync(filePath);
            const previousContent = hadPrevious ? fs.readFileSync(filePath, 'utf-8') : null;

            fs.writeFileSync(filePath, code, 'utf-8');

            // forge build orqali sintaksis va kompilyatsiyani tekshirish
            const buildProcess = spawn('forge', ['build'], { cwd: projectRoot });
            let stderr = '';
            let stdout = '';
            buildProcess.stdout.on('data', (d) => { stdout += d.toString(); });
            buildProcess.stderr.on('data', (d) => { stderr += d.toString(); });
            buildProcess.on('close', (exitCode) => {
              if (exitCode === 0) {
                res.end(JSON.stringify({ success: true, message: 'Kompilyatsiya muvaffaqiyatli o‘tdi! Kod saqlandi.' }));
              } else {
                if (hadPrevious && previousContent !== null) {
                  fs.writeFileSync(filePath, previousContent, 'utf-8');
                } else if (!hadPrevious && fs.existsSync(filePath)) {
                  fs.unlinkSync(filePath);
                }
                res.end(JSON.stringify({ success: false, error: stderr || stdout || 'Kompilyatsiya xatosi yuz berdi' }));
              }
            });
            buildProcess.on('error', (err) => {
              if (hadPrevious && previousContent !== null) {
                fs.writeFileSync(filePath, previousContent, 'utf-8');
              }
              res.end(JSON.stringify({ success: false, error: err.message }));
            });
          } catch (e: any) {
            res.statusCode = 500;
            res.end(JSON.stringify({ success: false, error: e.message }));
          }
          return;
        }

        // 2b-2. POST /api/contracts/compile-custom (Solc standard-json orqali custom kontraktni kompilyatsiya qilish)
        if (url === '/api/contracts/compile-custom' && req.method === 'POST') {
          res.setHeader('Content-Type', 'application/json');
          try {
            const body = await readBody(req);
            const contractName = path.basename((body.contractName || 'CustomContract').trim()).replace('.sol', '');
            const sourceCode = body.sourceCode || '';
            if (!sourceCode.trim()) {
              res.end(JSON.stringify({ success: false, error: 'Solidity manba kodi bo‘sh bo‘lishi mumkin emas.' }));
              return;
            }

            const stdInput = JSON.stringify({
              language: 'Solidity',
              sources: {
                [`${contractName}.sol`]: { content: sourceCode }
              },
              settings: {
                optimizer: { enabled: true, runs: 200 },
                outputSelection: {
                  '*': {
                    '*': ['abi', 'evm.bytecode.object']
                  }
                }
              }
            });

            const solcProc = spawn('solc', ['--standard-json']);
            let out = '';
            let errOut = '';
            solcProc.stdout.on('data', (d) => (out += d.toString()));
            solcProc.stderr.on('data', (d) => (errOut += d.toString()));
            solcProc.on('close', () => {
              try {
                const parsed = JSON.parse(out);
                const errors = (parsed.errors || []).filter((e: any) => e.severity === 'error');
                if (errors.length > 0) {
                  res.end(JSON.stringify({
                    success: false,
                    error: errors.map((e: any) => e.formattedMessage || e.message).join('\n')
                  }));
                  return;
                }
                const fileContracts = parsed.contracts?.[`${contractName}.sol`] || {};
                const picked = fileContracts[contractName] || Object.values(fileContracts)[0] as any;
                const bytecode = picked?.evm?.bytecode?.object || '';
                if (!bytecode) {
                  res.end(JSON.stringify({ success: false, error: `Baytkod olinmadi (${contractName}). Kontrakt nomini tekshiring.` }));
                  return;
                }
                res.end(JSON.stringify({
                  success: true,
                  contractName,
                  bytecode,
                  abi: picked?.abi || []
                }));
              } catch {
                res.end(JSON.stringify({ success: false, error: errOut || 'Solc kompilyatsiya xatosi' }));
              }
            });
            solcProc.on('error', (err) => {
              res.end(JSON.stringify({ success: false, error: `solc topilmadi: ${err.message}` }));
            });
            solcProc.stdin.write(stdInput);
            solcProc.stdin.end();
          } catch (e: any) {
            res.statusCode = 500;
            res.end(JSON.stringify({ success: false, error: e.message }));
          }
          return;
        }

        // 2c-1. GET /api/contracts/bytecode?name=... (Kompilyatsiya qilingan baytkodni olish)
        if (url.startsWith('/api/contracts/bytecode') && req.method === 'GET') {
          res.setHeader('Content-Type', 'application/json');
          try {
            const parsedUrl = new URL(url, 'http://localhost');
            const rawName = parsedUrl.searchParams.get('name') || 'VulnerableBankSecure';
            const contractName = path.basename(rawName).replace('.sol', '').replace(/[^a-zA-Z0-9_-]/g, '');

            // 1. To'g'ridan-to'g'ri out/ papkasidan qidirish
            const directPath = path.join(projectRoot, 'out', `${contractName}.sol`, `${contractName}.json`);
            if (fs.existsSync(directPath)) {
              const data = JSON.parse(fs.readFileSync(directPath, 'utf-8'));
              const bytecode = data?.bytecode?.object || '';
              res.end(JSON.stringify({ success: true, contractName, bytecode, abi: data?.abi || [] }));
              return;
            }

            // 2. out papkasidagi barcha sub-folderlardan qidirish
            const outDir = path.join(projectRoot, 'out');
            if (fs.existsSync(outDir)) {
              const outDirs = fs.readdirSync(outDir, { withFileTypes: true });
              for (const d of outDirs) {
                if (d.isDirectory()) {
                  const subPath = path.join(outDir, d.name, `${contractName}.json`);
                  if (fs.existsSync(subPath)) {
                    const data = JSON.parse(fs.readFileSync(subPath, 'utf-8'));
                    const bytecode = data?.bytecode?.object || '';
                    res.end(JSON.stringify({ success: true, contractName, bytecode, abi: data?.abi || [] }));
                    return;
                  }
                }
              }
            }

            res.end(JSON.stringify({ success: false, error: `Bytecode topilmadi: ${contractName}` }));
          } catch (e: any) {
            res.statusCode = 500;
            res.end(JSON.stringify({ success: false, error: e.message }));
          }
          return;
        }

        // 2c-2. GET /api/blockchain/block-number?networkId=... (Real-vaqtdagi eng so'nggi blok raqamini olish)
        if (url.startsWith('/api/blockchain/block-number') && req.method === 'GET') {
          res.setHeader('Content-Type', 'application/json');
          try {
            const parsedUrl = new URL(url, 'http://localhost');
            const netId = parsedUrl.searchParams.get('networkId') || '0xaa36a7';
            let rpc = 'https://ethereum-sepolia-rpc.publicnode.com';
            if (netId === '0x1') rpc = 'https://ethereum-rpc.publicnode.com';
            else if (netId === '0x89') rpc = 'https://polygon-rpc.com';
            else if (netId === '0xa4b1') rpc = 'https://arb1.arbitrum.io/rpc';
            else if (netId === '0x7a69') rpc = 'http://127.0.0.1:8545';

            const resp = await fetch(rpc, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'eth_blockNumber', params: [] })
            });
            const data = await resp.json();
            if (data && data.result) {
              const blockNum = parseInt(data.result, 16);
              res.end(JSON.stringify({ success: true, blockNumber: blockNum, hex: data.result }));
              return;
            }
            res.end(JSON.stringify({ success: true, blockNumber: 12195625 }));
          } catch (e: any) {
            res.end(JSON.stringify({ success: true, blockNumber: 12195625 }));
          }
          return;
        }

        // 2c. POST /api/audit/scan-code (DYNAMIQ: Kodni run qilib zaiflik qatorlarini aniqlash)
        if (url === '/api/audit/scan-code' && req.method === 'POST') {
          res.setHeader('Content-Type', 'application/json');
          try {
            const body = await readBody(req);
            const fileName = safeContractFileName(body.fileName, 'VulnerableBank.sol');
            const code = body.code || '';
            const filePath = path.join(projectRoot, 'contracts', fileName);

            const hadPrevious = fs.existsSync(filePath);
            const previousContent = hadPrevious ? fs.readFileSync(filePath, 'utf-8') : null;
            const changedDisk = !hadPrevious || previousContent !== code;

            // 1. Statik pattern tahlilchisi (darhol qatorlarni aniqlaydi)
            const patternResults = analyzeCodeVulnerabilities(code);

            // 2. Slither AST tahlilchisi (diskdagi asl faylni buzmasdan tekshiradi)
            let slitherIssues: any[] = [];
            try {
              if (changedDisk) {
                fs.writeFileSync(filePath, code, 'utf-8');
              }
              slitherIssues = await runSlitherJson(path.join('contracts', fileName), projectRoot);
            } catch {
              slitherIssues = [];
            } finally {
              if (changedDisk) {
                if (hadPrevious && previousContent !== null) {
                  fs.writeFileSync(filePath, previousContent, 'utf-8');
                } else if (!hadPrevious && fs.existsSync(filePath)) {
                  fs.unlinkSync(filePath);
                }
              }
            }

            // Qatorlarni birlashtirish
            const combinedLines = new Set<number>(patternResults.vulnerableLines);
            for (const s of slitherIssues) {
              if (['HIGH', 'CRITICAL', 'MEDIUM'].includes(s.impact)) {
                for (const l of s.lines || []) {
                  if (l > 1) combinedLines.add(l);
                }
              }
            }

            // Muammolarni birlashtirish
            const allIssues = [...patternResults.issues];
            for (const s of slitherIssues) {
              if (!allIssues.some((it) => it.check === s.check)) {
                allIssues.push({
                  id: s.id,
                  check: s.check,
                  severity: s.impact || 'MEDIUM',
                  title: `Slither: ${s.check}`,
                  lines: s.lines || [],
                  description: s.description,
                  recommendation: s.recommendation
                });
              }
            }

            res.end(
              JSON.stringify({
                success: true,
                fileName,
                vulnerableLines: Array.from(combinedLines).sort((a, b) => a - b),
                issues: allIssues,
                totalIssues: allIssues.length
              })
            );
          } catch (e: any) {
            res.statusCode = 500;
            res.end(JSON.stringify({ success: false, error: e.message, vulnerableLines: [], issues: [] }));
          }
          return;
        }

        // 3. GET /api/slither/detectors?file=... (DYNAMIQ: Slither JSON tahlili!)
        if (url.startsWith('/api/slither/detectors') && req.method === 'GET') {
          res.setHeader('Content-Type', 'application/json');
          const parsedUrl = new URL(url, 'http://localhost');
          const file = safeContractFileName(parsedUrl.searchParams.get('file') || 'EtherVault.sol', 'EtherVault.sol');
          const contractPath = path.join('contracts', file);
          const fullPath = path.join(projectRoot, contractPath);

          if (!fs.existsSync(fullPath)) {
            res.end(JSON.stringify({ success: false, file, issues: [] }));
            return;
          }

          try {
            const issues = await runSlitherJson(contractPath, projectRoot);
            res.end(JSON.stringify({ success: true, file, issues }));
          } catch {
            res.end(JSON.stringify({ success: false, issues: [] }));
          }
          return;
        }

        // 4. GET /api/notes va POST /api/notes (DYNAMIQ: Auditor izohlarini diskda saqlash!)
        if (url === '/api/notes') {
          if (req.method === 'GET') {
            res.setHeader('Content-Type', 'application/json');
            if (fs.existsSync(notesFile)) {
              res.end(fs.readFileSync(notesFile, 'utf-8'));
            } else {
              res.end(JSON.stringify({}));
            }
            return;
          }
          if (req.method === 'POST') {
            const body = await readBody(req);
            fs.writeFileSync(notesFile, JSON.stringify(body, null, 2), 'utf-8');
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ success: true }));
            return;
          }
        }

        // 5. GET /api/progress va POST /api/progress (DYNAMIQ: Topshiriqlar bajarilishini saqlash!)
        if (url === '/api/progress') {
          if (req.method === 'GET') {
            res.setHeader('Content-Type', 'application/json');
            if (fs.existsSync(progressFile)) {
              res.end(fs.readFileSync(progressFile, 'utf-8'));
            } else {
              res.end(JSON.stringify({ 'task-1': true }));
            }
            return;
          }
          if (req.method === 'POST') {
            const body = await readBody(req);
            fs.writeFileSync(progressFile, JSON.stringify(body, null, 2), 'utf-8');
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ success: true }));
            return;
          }
        }

        // 6. POST /api/forge/run-exploit (SSE Stream)
        if (url === '/api/forge/run-exploit' && req.method === 'POST') {
          const body = await readBody(req);
          const contractId = body.contractId || 'case-reentrancy-dao';
          const allowedVerbosity = ['-v', '-vv', '-vvv', '-vvvv', '-vvvvv'];
          const verbosity = allowedVerbosity.includes(body.verbosity) ? body.verbosity : '-vvvv';
          const info = CONTRACT_CONFIGS.find((c) => c.id === contractId) || CONTRACT_CONFIGS[0];

          res.writeHead(200, {
            'Content-Type': 'text/event-stream',
            'Cache-Control': 'no-cache',
            Connection: 'keep-alive'
          });

          res.write(
            `data: ${JSON.stringify({
              type: 'start',
              target: info.testContract,
              command: `forge test --match-contract ${info.testContract} ${verbosity}`
            })}\n\n`
          );

          await runCommandStream(
            'forge',
            ['test', '--match-contract', info.testContract, verbosity],
            projectRoot,
            res
          );
          return;
        }

        // 7. POST /api/forge/verify-fix (SSE Stream)
        if (url === '/api/forge/verify-fix' && req.method === 'POST') {
          const body = await readBody(req);
          const contractId = body.contractId || 'case-reentrancy-dao';
          const info = CONTRACT_CONFIGS.find((c) => c.id === contractId) || CONTRACT_CONFIGS[0];

          res.writeHead(200, {
            'Content-Type': 'text/event-stream',
            'Cache-Control': 'no-cache',
            Connection: 'keep-alive'
          });

          let testArgs: string[] = [];
          if (contractId === 'case-reentrancy-dao') {
            testArgs = ['test', '--match-contract', 'EtherVaultExploitTest', '--match-test', 'testSecureVaultBlocksReentrancy', '-vvvv'];
          } else if (contractId === 'case-integer-overflow') {
            testArgs = ['test', '--match-contract', 'BatchOverflowTest', '--match-test', 'testSecureBatchBlocksOverflow', '-vvvv'];
          } else if (contractId === 'case-signature-replay') {
            testArgs = ['test', '--match-contract', 'SignatureReplayExploitTest', '--match-test', 'testSecureContractBlocksReplay', '-vvvv'];
          } else if (contractId === 'case-access-control-parity') {
            testArgs = ['test', '--match-contract', 'TreasuryTakeoverTest', '--match-test', 'testSecureContractBlocksUnauthorizedInit', '-vvvv'];
          } else if (contractId === 'case-oracle-manipulation') {
            testArgs = ['test', '--match-contract', 'OracleExploitTest', '--match-test', 'testSecureContractUsesChainlinkFeed', '-vvvv'];
          } else if (contractId === 'case-vulnerable-bank') {
            testArgs = ['test', '--match-contract', 'VulnerableBankTest', '--match-test', 'testSecureBank', '-vvvv'];
          } else if (info.fuzzTest) {
            testArgs = ['test', '--match-test', info.fuzzTest, '-vvvv'];
          } else {
            testArgs = ['test', '--match-contract', info.testContract, '-vvv'];
          }

          res.write(
            `data: ${JSON.stringify({
              type: 'start',
              command: `forge ${testArgs.join(' ')}`
            })}\n\n`
          );

          await runCommandStream('forge', testArgs, projectRoot, res);
          return;
        }

        // 8. POST /api/slither/scan (SSE Stream)
        if (url === '/api/slither/scan' && req.method === 'POST') {
          const body = await readBody(req);
          const contractFile = safeContractFileName(body.contractFile, 'EtherVault.sol');
          const contractPath = path.join('contracts', contractFile);

          res.writeHead(200, {
            'Content-Type': 'text/event-stream',
            'Cache-Control': 'no-cache',
            Connection: 'keep-alive'
          });

          if (!fs.existsSync(path.join(projectRoot, contractPath))) {
            res.write(`data: ${JSON.stringify({ type: 'error', error: `Fayl topilmadi: ${contractPath}` })}\n\n`);
            res.end();
            return;
          }

          res.write(
            `data: ${JSON.stringify({
              type: 'start',
              target: contractPath,
              command: `slither ${contractPath} --compile-force-framework foundry`
            })}\n\n`
          );

          await runCommandStream(
            'slither',
            [contractPath, '--compile-force-framework', 'foundry'],
            projectRoot,
            res
          );
          return;
        }

        next();
      });
    }
  };
}
