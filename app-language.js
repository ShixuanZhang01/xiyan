// Follow the device. Only change known interface labels, never form values,
// original recipe posts, log entries, or identifiers used for storage.
(() => {
 if(!document.documentElement.lang.startsWith('zh'))return;
 const words=new Map(Object.entries({
 'Nothing picked yet':'还没选食材','Earlier logs':'过往记录','Morning and evening routine':'早晚护肤','Morning and night routine':'早晚护肤','Skincare tips':'护肤建议','Treatment start date':'护理开始日期','Check a skincare idea':'咨询护肤方案','Device sync':'设备同步','AI check-in':'AI 回顾','Log a meal, workout or skin check to get started.':'记录一餐、一次训练或皮肤状态，就可以开始回顾。','Not connected, tap to set up':'未连接，点这里设置','Log a meal to start your day.':'记下今天吃的第一餐。','Nothing logged today.':'今天还没有记录。','e.g. cleanser, moisturiser and SPF. Cheeks felt dry.':'例如，洁面、保湿和防晒。脸颊有些干。','Forgot one yesterday?':'昨天有漏记？','Log it for yesterday':'补记到昨天','Supplements worth considering: evidence and cautions':'补剂资料与注意事项','Log a meal first':'先记一餐','This week':'本周','40–50 min at a moderate pace':'中等强度 40–50 分钟','MON':'周一','TUE':'周二','WED':'周三','THU':'周四','FRI':'周五','SAT':'周六','SUN':'周日','TODAY':'今天','Before training':'训练前','After training':'训练后','Choose':'请选择','Add photos':'添加照片','Meal':'餐食','Last night':'昨晚','Already logged':'已记录','Sync failed':'同步失败','Waiting to sync':'等待同步','Check what was recognised. Only selected entries will be saved. Existing records are kept.':'先核对识别结果，只保存勾选项，已有记录会保留。','Set up AI in Profile to split this entry.':'请先到「我的」设置 AI，再拆分记录。','Reading your entry…':'正在整理…','Use my last routine':'复用上次的护肤记录','Today':'今天','Food':'饮食','Training':'训练','Skin':'皮肤','Insights':'趋势','Profile':'我的','Meals':'饮食记录','Cook':'做饭','Menu':'菜单','Supplements':'补剂',
 'Save':'保存','Cancel':'取消','Close':'关闭','Edit':'编辑','Delete':'删除','Remove':'移除','Clear':'清空','Review':'查看','Breakfast':'早饭','Lunch':'午饭','Dinner':'晚饭','Snack':'加餐',
 'Log a meal':'记一餐','Log breakfast':'记早饭','Log lunch':'记午饭','Log dinner':'记晚饭','I’ve eaten':'吃过了','Not yet':'还没吃','Skip today':'今天跳过','Based on the current time':'根据现在的时间提醒','More options':'更多选项','Take a photo':'拍照或选图','What was on your plate?':'这顿吃了什么？','Analyze with AI':'AI 分析','Save meal':'保存这餐','Save entry':'保存记录','Eaten today':'今天吃了什么','Save a meal to see its ingredients and score here.':'记下一餐，就能看到食材和评分。','Meal ideas & trends':'饮食建议与趋势','Ideas for your next meal':'下一餐吃什么','Food trends':'饮食趋势','Check a meal idea':'问问这顿怎么吃','How meal ratings work':'评分怎么算','Meal time and reminders':'用餐时间和提醒','Packaged food label':'包装食品营养表',
 'Build a basket':'选食材','Pick a few ingredients and see what you can cook.':'选几样手边的食材，看看能做什么。','Type or scan ingredients':'输入或拍照识别食材','What ingredients do you have?':'你有哪些食材？','Find dishes':'找菜谱','Your basket':'食材篮','Surprise me':'随机搭配','Meal mood':'想吃什么','Any mood':'不限','Search ingredients':'搜索食材','Protein':'蛋白质','Vegetables':'蔬菜','Fruit':'水果','Carbs':'主食','Dairy':'奶制品','Flavour':'调料','Pantry':'干货','Frozen':'冷冻','See dishes':'看推荐','Ingredient sources':'食材来源','Edit basket':'修改食材','Cook from your basket':'用这些食材做饭','Find a recipe':'找做法','Search by ingredients':'按食材搜索','Your picks':'为你推荐','Everyday meal':'日常餐','Ready to cook':'食材已齐','Ingredients & method':'食材和做法','Servings':'份数','How to make it':'制作步骤','In your basket':'已选食材','Check your pantry':'确认调料','To add':'还缺这些','More ideas':'更多菜谱','Best fit':'最适合','Log one serving':'记一份到今天','Logged in Meals':'已记入饮食','Turn':'旋转','3D preview':'模拟预览','More recipes & 3D previews':'其他菜谱和模拟预览',
 'Xiaohongshu':'小红书','My recipes':'我的收藏','Search Xiaohongshu':'小红书搜做法','Find on Xiaohongshu':'去小红书搜做法','＋ Import':'＋ 导入','＋ Import a recipe':'＋ 导入菜谱','Find a post you like. Import it once to see its photo and recipe here.':'找到喜欢的笔记后，导入一次就能在这里看图和做法。','No saved match yet. Open a search, then import a post you like.':'收藏里还没有匹配的菜。去小红书搜一搜，再导入喜欢的笔记。','Post link or share text':'笔记链接或分享文字','Paste the Xiaohongshu share link':'粘贴小红书分享链接','Finished dish':'成品图','Choose the photo from this post':'选这篇笔记里的照片','Recipe text, screenshots & AI':'笔记正文、做法截图和 AI 分析','Method screenshots · up to 2':'做法截图，最多 2 张','Recipe text · optional':'笔记正文（选填）','Include quantities and servings for a calorie estimate':'带上用量和份数，便于估算热量','Analyze recipe with AI':'AI 分析菜谱','Dish name':'菜名','Ingredients · names only':'食材名称，用逗号隔开','Method · one step per line':'做法，每行一步','Leave blank to follow the original post':'留空可直接看原帖','kcal per serving · optional':'每份热量（千卡，选填）','If listed in the post':'可填原帖标注的热量','Save recipe':'收藏菜谱','Posts, photos and AI notes sync to your private GitHub repo when connected. They’re not in exported backups.':'连接后，笔记、图片和分析会同步到你的 GitHub 私有仓库。导出的备份不含这些收藏。','Best saved match · Xiaohongshu':'最匹配的收藏 · 小红书','Saved recipe · Xiaohongshu':'收藏 · 小红书','Open original post ↗':'打开原帖 ↗','Calories per serving':'每份目标热量','Apply':'应用','Any':'不限','Energy unknown':'热量待确认','Balance unknown':'搭配待确认','AI · Meal balance':'AI 营养分析','Saved on this device.':'已保存到本机。','Find another take on this dish.':'再看看别的做法。','Reading the recipe…':'正在读菜谱…','Check the details, then save.':'核对后再保存。','Prawns, eggs, spring onions':'虾仁，鸡蛋，葱','e.g. Prawns with eggs':'例如，虾仁滑蛋','Set up AI in Profile or type the recipe below.':'可到「我的」设置 AI，也可以在下面手动填写。',
 'Scan a menu':'拍菜单','Photograph the dishes or paste the menu. Compare the ingredients and see what you can ask to change.':'拍下菜单或粘贴文字，对比食材，看看点餐时可以怎么改。','Paste menu text':'粘贴菜单文字','Paste dish names and descriptions':'粘贴菜名和描述','Top picks':'推荐菜品','Log':'记录','Daily list':'日常清单','Today’s plan':'今日安排','Safety check':'注意事项','Evidence':'依据','What did you take today?':'今天吃了什么补剂？','Read and log':'识别并记录','Use & precautions':'用法与注意事项',
 'Workout':'训练','This week':'本周','Suggested workout':'建议训练','Cardio':'有氧','Use this plan':'用这个计划','Make my own':'自己安排','Other plans':'其他计划','Log without a plan':'直接记录','Workout details':'训练详情','Check before you try':'开始前先确认','Why these workouts are suggested':'训练安排依据','Training and acne':'训练与痘痘',
 'Routine':'护肤','Photos':'照片','Log your routine':'记录护肤','What did you use?':'用了什么？','Save routine':'保存护肤记录','Use my last routine':'复用上次的护肤记录','Logged today':'今天的记录','Routine & history':'护肤与历史','Skin check-in':'皮肤打卡','Skin photos':'皮肤照片','Daylight, same angle.':'用自然光，保持相同角度。','Save photo':'保存照片','Take or choose a photo':'拍照或选择照片','Front':'正面','Left':'左脸','Right':'右脸','New spots today':'今天新长的痘','Irritation':'刺激感','Save note':'保存备注','Skincare':'护肤','Morning routine':'早间护肤','Evening routine':'晚间护肤','Before washing':'洗脸前','After washing':'洗脸后',
 'Sleep':'睡眠','Log last night':'记昨晚睡眠','Sleep history':'睡眠记录','Your week':'本周回顾','Habit score':'习惯评分','See logs':'查看记录','No entries':'暂无记录','Log enough in 2 areas to get a score.':'至少有两个方面的记录才能评分。','No spot counts yet':'还没有记录痘痘数量','Log new spots in your daily check-in.':'在皮肤打卡中记录新长的痘。','Trends over time':'变化趋势','Meals logged':'用餐次数','Workout time':'训练时长','New spots':'新长的痘','7 days':'7 天','28 days':'28 天','No entries in this period':'这段时间还没有记录','Add a record':'去记录','Logs & details':'记录详情','Skin changes 1–3 days later':'1–3 天后的皮肤变化','Patterns in your logs':'记录中的规律','Your logs in numbers':'数据汇总','Notes and earlier entries':'备注与补记','Recent notes':'近期备注','Log a few things at once':'一次记几件事','Review with AI':'用 AI 整理','Save selected':'保存勾选项','Type or dictate with your keyboard. Add up to three photos. Your AI will read these together so you can review the entries first.':'打字或用键盘语音输入，最多加 3 张照片。AI 会分类整理，核对后再保存。','I slept 7 hours, ate eggs on toast and used SPF.':'昨晚睡了 7 个小时，吃了鸡蛋吐司，涂了防晒。','Log new spots, including zero, alongside meals, sleep or activity. Comparisons need at least three checks in each group.':'每天记录新长的痘，没有也记 0。每组至少需要 3 天的相关记录才能比较。',
 'Your profile':'个人资料','Add photo':'添加照片','Edit personal details':'编辑个人资料','App preferences':'应用设置','AI analysis':'AI 分析','Set up AI':'设置 AI','Saved on this device':'已存在本机','Synced':'已同步','Sync now':'立即同步','Syncing…':'同步中…','Backups':'备份','Sync your phone and computer':'同步手机和电脑','Export backup':'导出备份','Import backup':'导入备份'
 }));
 function label(s){
  const text=s.trim();
  if(!text)return s;
  const out=words.get(text)||text
   .replace(/^(\d+) ingredients? picked$/,'已选 $1 种食材')
   .replace(/^(\d+) matches$/,'$1 个匹配项')
   .replace(/^All dishes · (\d+)$/,'全部 · $1')
   .replace(/^No extras · (\d+)$/,'食材齐全 · $1')
   .replace(/^(\d+) main ingredients$/,'$1 样主料')
   .replace(/^(.+) · (\d+)\/7 days logged$/,'$1 · 已记录 $2/7 天')
   .replace(/^(\d+) min logged$/,'已记录 $1 分钟')
   .replace(/^(\d+) meals?$/,'$1 餐')
   .replace(/^Today · /,'今天 · ')
   .replace(/^planned workouts · cardio$/,'次计划训练 · 有氧')
   .replace(/^planned workouts · cardio /,'次计划训练 · 有氧 ')
   .replace(/^(\d+) of (\d+)$/,'$1 / $2')
   .replace(/^(\d+) min$/,'$1 分钟')
   .replace(/^Photo details · Morning routine/,'照片信息 · 早间护肤')
   .replace(/^Photo details · Evening routine/,'照片信息 · 晚间护肤')
   .replace(/^(.+) kcal \/ serve$/,'每份 $1 千卡')
   .replace(/^Connected to /,'已连接至 ')
   .replace(/^Have this again\? /,'再吃一次？')
   .replace(/^(\d+) ingredients$/,'$1 种食材').replace(/^Show (\d+) more$/,'再看 $1 个')
   .replace(/^(\d+) \/ (\d+) main ingredients · All on hand$/,'主料 $1 / $2，已齐')
   .replace(/^Balance ([\d–]+)\/10$/,'营养搭配 $1/10').replace(/^([\d–]+) kcal \/ serve$/,'每份 $1 千卡')
   .replace(/^Have you had (breakfast|lunch|dinner)\?$/,(_,meal)=>'吃过'+words.get(meal[0].toUpperCase()+meal.slice(1))+'了吗？');
  return s.replace(text,out);
 }
 function update(node){
  if(node.nodeType===3){
   const p=node.parentElement;
   if(!p||p.closest('script,style,textarea,[translate=no],[contenteditable],.note-row strong,.note-photo,.note-original,.note-body h3,.note-method p,.note-method ol,.meal .tx,.note-feedback p,#quick-result label,option:not([value])'))return;
   const next=label(node.data);if(next!==node.data)node.data=next;
  }else if(node.nodeType===1&&!node.matches('script,style,svg')){
   for(const k of ['placeholder','aria-label']){
    const v=node.getAttribute(k);if(v&&words.has(v))node.setAttribute(k,words.get(v));
   }
   node.childNodes.forEach(update);
  }
 }
 update(document.body);
 new MutationObserver(changes=>{
  for(const c of changes)if(c.type==='characterData')update(c.target);else c.addedNodes.forEach(update);
 }).observe(document.body,{subtree:true,childList:true,characterData:true});
})();
