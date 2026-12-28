// Android uses the system file picker for explicit JSON backup and restore.
$('export').onclick=()=>{
  if(window.OneulFiles)window.OneulFiles.exportJson(JSON.stringify(backupPayload(entries,customExercises),null,2),'오늘한칸-'+todayKey()+'.json');
};
$('import').onclick=()=>{if(window.OneulFiles)window.OneulFiles.importJson();};
window.oneulReceiveBackup=raw=>{
  const err=$('backupError');err.hidden=true;
  try{
    if(typeof raw!=='string'||new TextEncoder().encode(raw).length>5*1024*1024)throw new Error('large backup');
    const restored=parseBackup(raw),p=JSON.parse(raw);
    const includesCustom=Object.prototype.hasOwnProperty.call(p,'customExercises');
    const restoredCustom=includesCustom?ExerciseSearch.cleanCustoms(p.customExercises):customExercises;
    if((entries.length||(includesCustom&&customExercises.length))&&!confirm('현재 기록 '+entries.length+'건을 백업의 '+restored.length+'건으로 바꿀까요?'+(includesCustom?' 내 운동 사전 '+customExercises.length+'개도 '+restoredCustom.length+'개로 바뀝니다.':' 내 운동 사전은 유지됩니다.')))return;
    save(restored,restoredCustom);$('backupDialog').close();render();notice('백업에서 '+restored.length+'건을 복원했어요.');
  }catch{err.textContent='복원하지 못했어요. 이 앱에서 내보낸 JSON 백업인지, 저장 공간을 확인해 주세요.';err.hidden=false;}
};
window.oneulBack=()=>{
  const dialogs=[...document.querySelectorAll('dialog[open]')];
  if(!dialogs.length)return false;
  const top=dialogs.at(-1);
  // Collapse the optional title picker first, without changing the title or draft.
  if(top===$('editor')&&closeTitleParts()){refreshRoutineSuggestions();return true;}
  // Back is consumed even if the user cancels; never exit over an unsaved editor.
  if(top===$('editor')&&!canSwitchEditor())return true;
  top.close();return true;
};

// Native widget receives only unique dates of successfully saved completed diaries.
// Invalid or unreadable storage must not erase the last known widget snapshot.
function oneulSyncHabit(){
  if(!storageReadable||!window.OneulFiles||typeof window.OneulFiles.syncCompletedDates!=='function')return;
  try{
    window.OneulFiles.syncCompletedDates(JSON.stringify([...new Set(entries.filter(e=>e.status==='done').map(e=>e.date))].sort()));
  }catch{/* A widget failure cannot undo a saved workout. */}
}
const oneulSaveWorkouts=save;
save=function(list,custom=customExercises){
  oneulSaveWorkouts(list,custom);
  // A successful restore repairs unreadable storage, and should refresh the widget.
  storageReadable=true;
  oneulSyncHabit();
};
oneulSyncHabit();
$('habitGoal').onclick=()=>{if(window.OneulFiles&&window.OneulFiles.chooseHabitGoal)window.OneulFiles.chooseHabitGoal();};
window.oneulOpenCalendar=()=>{
  // Widget taps never discard an editor or an in-progress set entry.
  if($('editor').open)return;
  for(const dialog of document.querySelectorAll('dialog[open]'))dialog.close();
  setDate(todayKey());
};
