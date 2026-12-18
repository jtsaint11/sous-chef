update recipe_tweaks set label = replace(label, '⚡ ', '') where label like '%⚡%';
update recipe_tweaks set label = replace(label, '↻ ', '') where label like '%↻%';
