"""build_abyssal_fishing.py <mods dir>: lets Tide's fishing work in the Abyssal Plain.

Every fish Tide knows (its own, vanilla's and Hybrid Aquatic's, all defined in Tide's jar) is limited to
`minecraft:overworld`, so a line cast in the Abyssal Plain never found a catch ("Could not find a valid catch
for this context", Dec 2) and Hybrid Aquatic's Ominous Hook, which turns a catch into Karkinos, could not call
the boss there. This writes copies of a set of reef fish into kubejs/data with `strata:abyssal_plain` added to
their dimension list, and adds our biomes to Tide's saltwater tag.

A bobber only stays put where the water has air above it: cast under water it floats up to the ceiling and the
line snaps. So fishing here is done from a moon pool (a hole in the floor of a dry room, or the Lifepod's).

Re-run after a Tide update (the copies replace Tide's own files for these fish).
"""
import json, os, sys, zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'kubejs', 'data')
DIM = 'strata:abyssal_plain'
BIOMES = ['strata:abyssal_shelf', 'strata:bioluminescent_garden', 'strata:hydrothermal_field', 'strata:abyssal_plain', 'strata:the_trench']
FISH = {
    'minecraft': ['cod', 'tropical_fish', 'pufferfish'],
    'tide': ['angelfish', 'red_snapper', 'ocean_perch', 'manta_ray'],
    'hybrid_aquatic': ['clownfish', 'damselfish', 'parrotfish', 'surgeonfish', 'boxfish', 'squirrelfish', 'seahorse', 'trevally',
                       'flashlight_fish', 'lionfish', 'moray_eel', 'rockfish', 'sea_bass', 'stonefish'],
}


def main():
    mods = sys.argv[1]
    jar = next(f for f in os.listdir(mods) if f.lower().startswith('tide') and f.endswith('.jar'))
    z = zipfile.ZipFile(os.path.join(mods, jar))
    written = 0
    for ns, names in FISH.items():
        for name in names:
            path = f'data/{ns}/fishing/fish/saltwater/{name}.json'
            data = json.loads(z.read(path).decode('utf-8'))
            dims = [c for c in data['conditions'] if c['type'] == 'tide:dimension']
            if len(dims) != 1:
                sys.exit(f'{path}: expected one tide:dimension condition, found {len(dims)}')
            if DIM not in dims[0]['dimensions']:
                dims[0]['dimensions'].append(DIM)
            out = os.path.join(OUT, ns, 'fishing', 'fish', 'saltwater', name + '.json')
            os.makedirs(os.path.dirname(out), exist_ok=True)
            with open(out, 'w', encoding='utf-8', newline='\n') as f:
                json.dump(data, f, indent=2)
                f.write('\n')
            written += 1
    tag = os.path.join(OUT, 'tide', 'tags', 'worldgen', 'biome', 'is_saltwater.json')
    os.makedirs(os.path.dirname(tag), exist_ok=True)
    with open(tag, 'w', encoding='utf-8', newline='\n') as f:
        json.dump({'replace': False, 'values': BIOMES}, f, indent=2)
        f.write('\n')
    print(f'{written} fish from {jar}, saltwater tag with {len(BIOMES)} biomes')


if __name__ == '__main__':
    main()
