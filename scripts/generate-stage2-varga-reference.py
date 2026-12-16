"""Offline QA fixture generation only. Requires separately installed PySwissEph.
No runtime dependency, no private birth data, no production activation.
"""
import datetime as dt
import json
from decimal import Decimal, ROUND_FLOOR
from pathlib import Path
import swisseph as swe

OUT=Path(__file__).resolve().parents[1]/'fixtures/astrology/stage2-independent-d9-d10-reference.json'
signs=['Aries','Taurus','Gemini','Cancer','Leo','Virgo','Libra','Scorpio','Sagittarius','Capricorn','Aquarius','Pisces']
planets={'Sun':swe.SUN,'Moon':swe.MOON,'Mars':swe.MARS,'Mercury':swe.MERCURY,'Jupiter':swe.JUPITER,'Venus':swe.VENUS,'Saturn':swe.SATURN,'Rahu':swe.MEAN_NODE}
# Explicit sign sequences independently derived from BPHS 6.12 and 6.13.
d9_starts=(0,9,6,3,0,9,6,3,0,9,6,3)
d10_starts=(0,9,2,11,4,1,6,3,8,5,10,7)
def expected(lon,n):
    x=Decimal(str(lon)); natal=int(x//30); local=x-30*natal
    sector=int((local*n/30).to_integral_value(rounding=ROUND_FLOOR))
    return {'sign':signs[((d9_starts if n==9 else d10_starts)[natal]+sector)%12],'degree':float(local*n-30*sector)}

def main():
    swe.set_sid_mode(swe.SIDM_LAHIRI)
    flags=swe.FLG_MOSEPH|swe.FLG_SIDEREAL|swe.FLG_SPEED
    fixtures=[]
    for i in range(48):
        stamp=dt.datetime(1901,1,1,12,tzinfo=dt.timezone.utc)+dt.timedelta(days=977*i+((i*29)%365),hours=i%12,minutes=(i*17)%60)
        jd=swe.julday(stamp.year,stamp.month,stamp.day,stamp.hour+stamp.minute/60)
        longitude={}
        for p,id in planets.items():
            values,returned=swe.calc_ut(jd,id,flags)
            assert returned&swe.FLG_MOSEPH and returned&swe.FLG_SIDEREAL
            longitude[p]=values[0]%360
        longitude['Ketu']=(longitude['Rahu']+180)%360
        fixtures.append({'utc':stamp.isoformat(),'julianDay':jd,'planets':[{'planet':p,'absoluteLongitude':x,'D9':expected(x,9),'D10':expected(x,10)} for p,x in longitude.items()]})
    out={'schemaVersion':1,'qualification':'INDEPENDENT_LONGITUDE_AND_CLASSICAL_ARITHMETIC_ONLY','source':{'ephemeris':'PySwissEph Swiss Ephemeris Moshier','version':swe.version,'pythonVersion':swe.__version__,'ayanamsa':'Lahiri','node':'mean','coordinates':'geocentric apparent sidereal longitude','rules':['https://indike.org/pramana/in.astro.hora.yavana.brhatparasara.6#verse-6.12','https://vedicpupil.in/library/books/brihat-parashara-hora-shastra/chapter-6'],'ruleVerses':['6.12','6.13'],'note':'Computed expected signs and degrees from explicit sign-seed tables and Decimal arithmetic; not an externally published software-result fixture or predictive certification.'},'fixtures':fixtures,'publicEnabled':False,'expertCertified':False}
    OUT.write_text(json.dumps(out,ensure_ascii=False,separators=(',',':'))+'\n')
    print(f'{len(fixtures)} synthetic dates, {sum(len(f["planets"]) for f in fixtures)} source longitudes, {OUT.stat().st_size} bytes')
if __name__=='__main__':main()
