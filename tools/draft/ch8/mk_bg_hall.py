# 九座石像大廳調色：柱子的棕橘收成紫灰、地毯改酒紅、石像和地板帶一點紫，青綠火光不動（對齊戰鬥背景 bg_07）
from PIL import Image
import numpy as np
a=np.asarray(Image.open('bg/demon_palace_hall_src.png').convert('RGB')).astype(float);r,g,b=a[...,0],a[...,1],a[...,2];L=(a@[.3,.59,.11])[...,None]
c=lambda v:np.clip(v,0,1)[...,None]
red=c(((r-g)-1.45*(g-b)-14)/12)*c((r-g-18)/10)                      # 地毯、符文：紅得多、棕得少
brown=c((r-b-4)/14)*(1-red)                                          # 柱子
flame=c((g-r-35)/25)                                                 # 火
cool=(1-brown)*(1-red)*(1-flame)
o=a*flame+(L*np.array([.98,.85,.98])+np.array([1,0,2]))*brown+(L*np.array([1.95,.62,1.12])+np.array([6,0,4]))*red
o+=(a*.65+L*np.array([.98,.90,1.34])*.35)*cool
Image.fromarray(np.clip(o,0,255).round().astype('uint8')).save('bg/demon_palace_hall.png')
