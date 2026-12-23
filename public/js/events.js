/* Competition items from "Sargamela Manual 2026-27" (KNM Education Board).
   Each row: [code, category id, name as printed on the poster (Malayalam), English name, extra search words]
   Edit this list if the manual changes — nothing else needs touching. */
export const SARGAMELA = {
  categories: [
    { id: 'kids',      ml: 'കിഡ്സ്',       en: 'Kids' },
    { id: 'children',  ml: 'ചിൽഡ്രൻ',      en: 'Children' },
    { id: 'subjunior', ml: 'സബ് ജൂനിയർ',   en: 'Sub Junior' },
    { id: 'junior',    ml: 'ജൂനിയർ',       en: 'Junior' },
    { id: 'senior',    ml: 'സീനിയർ',       en: 'Senior' },
  ],
  // For girls only: a poster without a photo gets the girl picture.
  girlsOnly: ['55', '57', '59', '61'],
  // Sung or performed by a team: on a results poster the madrasa stands for the team.
  groups: ['07', '13', '27', '28', '40', '41', '58', '59', '60', '61'],
  events: [
    // കിഡ്സ്
    ['01', 'kids', 'ആംഗ്യഗാനം', 'Action Song'],
    ['02', 'kids', 'കഥ പറയൽ', 'Story Telling'],
    ['03', 'kids', 'ചിത്രം കളറിങ്', 'Colouring', 'coloring painting'],
    ['04', 'kids', 'മെമ്മറി ടെസ്റ്റ്', 'Memory Test'],
    ['05', 'kids', 'റൈം (ഇംഗ്ലീഷ്)', 'English Rhyme', 'rhymes'],
    ['06', 'kids', 'സംഭാഷണ ഗാനം', 'Conversation Song', 'dialogue'],
    ['07', 'kids', 'സംഘഗാനം (മലയാളം)', 'Group Song (Malayalam)'],

    // ചിൽഡ്രൻ
    ['08', 'children', 'ക്വുർആൻ പാരായണം', 'Quran Recitation', 'ഖുർആൻ ഖുര്‍ആന്‍ qirath qirat'],
    ['09', 'children', 'ഹിഫ്ള്', 'Hifz', 'hifdh hifl memorisation memorization'],
    ['10', 'children', 'പദ്യം ചൊല്ലൽ (അറബി)', 'Poem Recitation (Arabic)', 'padyam'],
    ['11', 'children', 'കഥ പറയൽ', 'Story Telling'],
    ['12', 'children', 'ഇസ്‌ലാമിക ഗാനം', 'Islamic Song', 'ഇസ്ലാമിക'],
    ['13', 'children', 'സംഘഗാനം (മലയാളം)', 'Group Song (Malayalam)'],
    ['14', 'children', 'കൈയെഴുത്ത് (അറബി)', 'Handwriting (Arabic)'],
    ['15', 'children', 'പെൻസിൽ ഡ്രോയിങ്', 'Pencil Drawing'],

    // സബ് ജൂനിയർ
    ['16', 'subjunior', 'ക്വുർആൻ പാരായണം', 'Quran Recitation', 'ഖുർആൻ ഖുര്‍ആന്‍ qirath qirat'],
    ['17', 'subjunior', 'ഹിഫ്ള്', 'Hifz', 'hifdh hifl memorisation memorization'],
    ['18', 'subjunior', 'പദപ്പയറ്റ്', 'Word Game (Padappayattu)', 'padapayattu'],
    ['19', 'subjunior', 'കേട്ടെഴുത്ത് (അറബി)', 'Dictation (Arabic)'],
    ['20', 'subjunior', 'പെൻസിൽ ഡ്രോയിങ്', 'Pencil Drawing'],
    ['21', 'subjunior', 'ക്വിസ് (മലയാളം)', 'Quiz (Malayalam)'],
    ['22', 'subjunior', 'തൗഹീദ് ഗാനം', 'Tawheed Song', 'thouheed tauheed'],
    ['23', 'subjunior', 'പദ്യം ചൊല്ലൽ (അറബി)', 'Poem Recitation (Arabic)', 'padyam'],
    ['24', 'subjunior', 'പ്രസംഗം (മലയാളം)', 'Speech (Malayalam)', 'prasangam elocution'],
    ['25', 'subjunior', 'പ്രസംഗം (അറബി)', 'Speech (Arabic)', 'prasangam elocution'],
    ['26', 'subjunior', 'പ്രസംഗം (ഇംഗ്ലീഷ്)', 'Speech (English)', 'prasangam elocution'],
    ['27', 'subjunior', 'സംഘഗാനം (അറബി)', 'Group Song (Arabic)'],
    ['28', 'subjunior', 'സംഘഗാനം (മലയാളം)', 'Group Song (Malayalam)'],

    // ജൂനിയർ
    ['29', 'junior', 'ക്വുർആൻ പാരായണം', 'Quran Recitation', 'ഖുർആൻ ഖുര്‍ആന്‍ qirath qirat'],
    ['30', 'junior', 'ഹിഫ്ള്', 'Hifz', 'hifdh hifl memorisation memorization'],
    ['31', 'junior', 'പെൻസിൽ ഡ്രോയിങ്', 'Pencil Drawing'],
    ['32', 'junior', 'പ്രബന്ധം (മലയാളം)', 'Essay (Malayalam)', 'prabandham'],
    ['33', 'junior', 'ഡിജിറ്റൽ പോസ്റ്റർ', 'Digital Poster'],
    ['34', 'junior', 'ക്വിസ് (മലയാളം)', 'Quiz (Malayalam)'],
    ['35', 'junior', 'പ്രസംഗം (മലയാളം)', 'Speech (Malayalam)', 'prasangam elocution'],
    ['36', 'junior', 'പ്രസംഗം (അറബി)', 'Speech (Arabic)', 'prasangam elocution'],
    ['37', 'junior', 'പ്രസംഗം (ഇംഗ്ലീഷ്)', 'Speech (English)', 'prasangam elocution'],
    ['38', 'junior', 'പദ്യം ചൊല്ലൽ (അറബി)', 'Poem Recitation (Arabic)', 'padyam'],
    ['39', 'junior', 'തൗഹീദ് ഗാനം', 'Tawheed Song', 'thouheed tauheed'],
    ['40', 'junior', 'സംഘഗാനം (മലയാളം)', 'Group Song (Malayalam)'],
    ['41', 'junior', 'സംഘഗാനം (അറബി)', 'Group Song (Arabic)'],

    // സീനിയർ
    ['42', 'senior', 'തജ്‌വീദോടുകൂടിയ ഹിഫ്ള്', 'Hifz with Tajweed', 'hifdh hifl thajweed tajwid'],
    ['43', 'senior', 'പ്രബന്ധം (മലയാളം)', 'Essay (Malayalam)', 'prabandham'],
    ['44', 'senior', 'പ്രബന്ധം (അറബി)', 'Essay (Arabic)', 'prabandham'],
    ['45', 'senior', 'പ്രബന്ധം (ഇംഗ്ലീഷ്)', 'Essay (English)', 'prabandham'],
    ['46', 'senior', 'വിവർത്തനം', 'Translation', 'malayalam arabic'],
    ['47', 'senior', 'ഡിജിറ്റൽ പോസ്റ്റർ നിർമാണം', 'Digital Poster Making'],
    ['48', 'senior', 'കാലിഗ്രഫി (അറബി)', 'Calligraphy (Arabic)'],
    ['49', 'senior', 'ക്വിസ് (അറബി)', 'Quiz (Arabic)'],
    ['50', 'senior', 'ടേബ്ൾ ടോക്ക്', 'Table Talk', 'ടേബിൾ'],
    ['51', 'senior', 'പ്രസംഗം (മലയാളം)', 'Speech (Malayalam)', 'prasangam elocution'],
    ['52', 'senior', 'പ്രസംഗം (അറബി)', 'Speech (Arabic)', 'prasangam elocution'],
    ['53', 'senior', 'പ്രസംഗം (ഇംഗ്ലീഷ്)', 'Speech (English)', 'prasangam elocution'],
    ['54', 'senior', 'പദ്യം ചൊല്ലൽ (അറബി) – ആൺ', 'Poem Recitation (Arabic) – Boys', 'padyam'],
    ['55', 'senior', 'പദ്യം ചൊല്ലൽ (അറബി) – പെൺ', 'Poem Recitation (Arabic) – Girls', 'padyam'],
    ['56', 'senior', 'തൗഹീദ് ഗാനം – ആൺ', 'Tawheed Song – Boys', 'thouheed tauheed'],
    ['57', 'senior', 'തൗഹീദ് ഗാനം – പെൺ', 'Tawheed Song – Girls', 'thouheed tauheed'],
    ['58', 'senior', 'സംഘഗാനം (അറബി) – ആൺ', 'Group Song (Arabic) – Boys'],
    ['59', 'senior', 'സംഘഗാനം (അറബി) – പെൺ', 'Group Song (Arabic) – Girls'],
    ['60', 'senior', 'സംഘഗാനം (മലയാളം) – ആൺ', 'Group Song (Malayalam) – Boys'],
    ['61', 'senior', 'സംഘഗാനം (മലയാളം) – പെൺ', 'Group Song (Malayalam) – Girls'],
    ['62', 'senior', 'ഹദീസ് പാഠം', 'Hadith Lesson', 'hadees hadeeth ഹദീഥ്'],
    ['63', 'senior', 'കൈയെഴുത്ത് മാഗസിൻ', 'Handwritten Magazine'],
  ],
};
