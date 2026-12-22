// The owner index orders equal keys by rowid, so the next page is a range seek.
export const participantPage =
  "SELECT rowid AS cursor,code,arm,stage,rating,result FROM participants WHERE owner=? AND rowid<? ORDER BY rowid DESC LIMIT 26";
export const householdRead = "SELECT profile,revision FROM plans WHERE owner=?";
export const interestRead =
  "SELECT feature,price FROM plus_interest WHERE owner=?";

export const studyTotals = `SELECT arm, count(*) AS completed,
 sum(json_extract(result,'$.after') - rating) AS movement,
 sum(json_extract(result,'$.days') AND json_extract(result,'$.months') AND json_extract(result,'$.action')) AS correct
 FROM participants WHERE owner=? AND stage='done' GROUP BY arm`;
