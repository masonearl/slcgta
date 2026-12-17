import type {Spawn} from '../../game'

// Reproducible street-level approaches to each block. Restrict incoming
// links to reviewed road positions, independent of save data.
const approaches:Record<string,Spawn>={
  delta:{x:-991.5,z:920.7,yaw:-2.355},
  depot:{x:-1167,z:902.8,yaw:-1.57,cameraYaw:-1.63},
  parking:{x:-1106,z:1141.5,yaw:-1.57,cameraYaw:-.87},
  gateway:{x:-1203,z:991,yaw:0,cameraYaw:-.52},
  zions:{x:-222,z:904,yaw:Math.PI/2,cameraYaw:2.08},
  eagle:{x:-145,z:904,yaw:Math.PI/2,cameraYaw:2.22},
  exchange:{x:-8.8,z:1047,yaw:Math.PI,cameraYaw:-2.49},
  keybank:{x:-8.8,z:965,yaw:Math.PI,cameraYaw:-2.59},
  court:{x:-8.8,z:913,yaw:Math.PI,cameraYaw:-2.58},
  regent:{x:-92,z:1131.4,yaw:-Math.PI/2,cameraYaw:-1.16},
  deseret:{x:-259,z:1145.3,yaw:Math.PI/2,cameraYaw:1.03},
  zcmi:{x:-235.6,z:993,yaw:0,cameraYaw:.62},
  mercantile:{x:-250.1,z:950,yaw:Math.PI,cameraYaw:2.14},
  mainbridge:{x:-235.8,z:1074,yaw:0,cameraYaw:.5},
  creek:{x:-186,z:1145,yaw:Math.PI/2,cameraYaw:1.15},
  alta:{x:-9,z:891,yaw:Math.PI,cameraYaw:2.33},
  tanner:{x:2.9,z:967,yaw:0,cameraYaw:1.19},
  belvedere:{x:-8.8,z:975,yaw:Math.PI,cameraYaw:2.22},
  social:{x:-8.8,z:1011,yaw:Math.PI,cameraYaw:2.22},
  state95:{x:4.8,z:1149,yaw:0,cameraYaw:.6},
  harmons:{x:79,z:1145,yaw:Math.PI/2,cameraYaw:.54},
  east:{x:235.5,z:1004,yaw:Math.PI,cameraYaw:-2.24},
  bank:{x:245,z:1074,yaw:0,cameraYaw:-.95},
  office:{x:173,z:1023.1,yaw:Math.PI/2,cameraYaw:1.06},
  garage:{x:114,z:1023.1,yaw:Math.PI/2,cameraYaw:2.88},
  north:{x:210,z:893.4,yaw:-Math.PI/2,cameraYaw:-2.67},
  stop:{x:3.2,z:1046,yaw:0,cameraYaw:.84},
  temple:{x:141,z:892,yaw:-Math.PI/2,cameraYaw:-2.21},
}
export function streetView(){
  const key=new URLSearchParams(location.search).get('view')??''
  if(Object.hasOwn(approaches,key))return approaches[key]
}
