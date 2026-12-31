import os; WORK=os.path.join(os.environ.get('WORK','.'),'')  # folder holding the downloads and in-between files
import numpy as np,sys,os,time; from scipy import ndimage as nd; from PIL import Image
S=WORK; sys.path.insert(0,S+'bake'); import pack as K
O=S+'snow/out'; t0=time.time(); G=nd.gaussian_filter; X0,Z0,C=-1728,-2048,1.5; M,N=3072,2304; sz=lambda f:round(os.path.getsize(O+'/'+f)/1e6,2); half=lambda a:a.reshape(a.shape[0]//2,2,a.shape[1]//2,2).mean((1,3))
